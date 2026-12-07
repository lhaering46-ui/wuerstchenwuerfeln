// Spielstand, Aktionen und Sichten. Läuft auf dem Laptop (Fernseher-Seite); im Test mit einem Ersatz für localStorage.
// Im Browser müssen logik.js davor geladen sein.
const logik = typeof module !== 'undefined' ? require('./logik') : { MIN, MAX, istSchnaps, rangliste, platzChance };

const SPIELSTAND = 'spielstand';
const ganzzahl = (x, von, bis) => Number.isInteger(x) && x >= von && x <= bis;

// speicher: etwas mit getItem/setItem/removeItem, im Browser localStorage.
function neuesSpiel(speicher) {
  const { MIN, MAX, istSchnaps, rangliste, platzChance } = logik;
  // namen: Namensliste des Abends. vergessen: Nummer der Runde, deren Reihenfolge nicht mehr vorgeschlagen wird.
  // erledigt: Nummern der Aktionen, die schon ausgeführt wurden (ein nach Verbindungsabbruch doppelt geschickter Eintrag zählt nur einmal)
  const leererStand = () => ({ runden: [], naechsteId: 1, namen: [], vergessen: null, erledigt: [] });
  const MERKEN = 500;
  let stand = leererStand();
  let defekt = null; // Meldung, wenn der gespeicherte Stand nicht lesbar ist. Dann wird nichts überschrieben.
  let chancenCache = null;

  const roh = speicher.getItem(SPIELSTAND);
  if (roh !== null) {
    try {
      stand = JSON.parse(roh);
      if (!Array.isArray(stand?.runden) || !Number.isInteger(stand.naechsteId)) throw new Error('falsche Form');
      // Alter Spielstand ohne Namensliste: aus den Runden füllen
      if (!Array.isArray(stand.namen)) stand.namen = [...new Set(stand.runden.flatMap((x) => x.personen.map((p) => p.name)))];
      if (!Array.isArray(stand.erledigt)) stand.erledigt = [];
    } catch {
      stand = leererStand();
      defekt = `Der gespeicherte Spielstand ist beschädigt. Er wurde nicht angerührt. „Neuer Spielabend" sichert eine Kopie und fängt neu an.`;
    }
  }
  const aktuelleRunde = () => stand.runden[stand.runden.length - 1];
  function laufendeRunde() {
    const r = aktuelleRunde();
    if (!r || r.beendet) throw new Error('Es läuft keine Runde');
    return r;
  }

  const gleich = (a, b) => a.toLowerCase() === b.toLowerCase();
  const hatName = (name) => stand.namen.some((n) => gleich(n, name));
  function gueltigerName(name) {
    name = typeof name === 'string' ? name.trim() : '';
    if (name.length < 1 || name.length > 40) throw new Error('Name fehlt oder ist zu lang');
    return name;
  }

  const aktionen = {
    neueRunde({ art, teilnehmer, gewinner }) {
      if (art !== 'hoch' && art !== 'tief') throw new Error('Art muss hoch oder tief sein');
      if (!ganzzahl(teilnehmer, 1, 1000)) throw new Error('Teilnehmerzahl ungültig');
      if (!ganzzahl(gewinner, 1, 100)) throw new Error('Gewinnerzahl ungültig');
      const alt = aktuelleRunde();
      if (alt && !alt.beendet) alt.beendet = true;
      stand.runden.push({ nr: stand.runden.length + 1, art, teilnehmer, gewinner, beendet: false, personen: [] });
    },
    einstellungen({ teilnehmer, gewinner }) {
      const r = laufendeRunde();
      if (!ganzzahl(teilnehmer, 1, 1000)) throw new Error('Teilnehmerzahl ungültig');
      if (!ganzzahl(gewinner, 1, 100)) throw new Error('Gewinnerzahl ungültig');
      Object.assign(r, { teilnehmer, gewinner });
    },
    person({ name, wuerfe }) {
      const r = laufendeRunde();
      name = gueltigerName(name);
      if (!Array.isArray(wuerfe) || wuerfe.length < 1 || wuerfe.length > 100) throw new Error('Mindestens ein Wurf nötig');
      if (!wuerfe.every((s) => ganzzahl(s, MIN, MAX))) throw new Error(`Summen müssen zwischen ${MIN} und ${MAX} liegen`);
      r.personen.push({ id: stand.naechsteId++, name, wuerfe });
      if (!hatName(name)) stand.namen.push(name);
    },
    nameDazu({ name }) {
      name = gueltigerName(name);
      if (hatName(name)) throw new Error('Der Name steht schon in der Liste');
      stand.namen.push(name);
    },
    nameWeg({ name }) {
      const i = stand.namen.findIndex((n) => n === name);
      if (i < 0) throw new Error('Name nicht gefunden');
      stand.namen.splice(i, 1);
    },
    // Läuft eine Runde, ist deren Vorrunde gemeint, sonst die gerade beendete.
    reihenfolgeVergessen() {
      const r = aktuelleRunde();
      stand.vergessen = r && !r.beendet ? stand.runden.length - 1 : stand.runden.length;
    },
    loeschen({ id }) {
      const r = laufendeRunde();
      const i = r.personen.findIndex((p) => p.id === id);
      if (i < 0) throw new Error('Eintrag nicht gefunden');
      r.personen.splice(i, 1);
    },
    beenden() {
      laufendeRunde().beendet = true;
    },
  };

  // Texte für das Fenster rechts: nur Zahlen des Abends und Rekorde aus beendeten Runden, nie Summen der laufenden Runde.
  // Gleicher Rekord: der früher Eingetragene bleibt (strenger Vergleich).
  function infos(r) {
    const alle = stand.runden.flatMap((x) => x.personen.map((p) => ({ nr: x.nr, beendet: x.beendet, name: p.name, wuerfe: p.wuerfe })));
    const zahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
    const schnaps = (liste) => liste.reduce((n, p) => n + p.wuerfe.filter(istSchnaps).length, 0);
    const wuerfe = alle.reduce((n, p) => n + p.wuerfe.length, 0);
    const leute = new Set(alle.map((p) => p.name.toLowerCase())).size;
    const text = [
      `${zahl(schnaps(alle), 'Schnapszahl', 'Schnapszahlen')} heute Abend (${schnaps(alle.filter((p) => p.nr === r.nr))} in dieser Runde)`,
      `${zahl(wuerfe, 'Wurf', 'Würfe')} heute Abend`,
      leute === 1 ? '1 Person dabei' : `${leute} Leute dabei`,
    ];
    let hoch = null, tief = null;
    for (const p of alle.filter((x) => x.beendet)) for (const summe of p.wuerfe) {
      if (!hoch || summe > hoch.summe) hoch = { summe, name: p.name, nr: p.nr };
      if (!tief || summe < tief.summe) tief = { summe, name: p.name, nr: p.nr };
    }
    if (hoch) text.push(`Höchster Wurf heute: ${hoch.summe} (${hoch.name}, Runde ${hoch.nr})`, `Niedrigster Wurf heute: ${tief.summe} (${tief.name}, Runde ${tief.nr})`);
    return text;
  }

  return {
    // Wirft einen Fehler mit Text für den Spielleiter. Bei Fehler bleibt der Stand wie er war.
    // id (optional): Nummer der Aktion. Eine schon erledigte Nummer wird übersprungen, ohne Fehler.
    aktion(name, daten = {}, id = null) {
      if (defekt) throw new Error('Spielstand beschädigt, siehe Meldung oben');
      if (!Object.hasOwn(aktionen, name)) throw new Error('Unbekannte Aktion');
      if (id !== null && stand.erledigt.includes(id)) return;
      const vorher = JSON.stringify(stand);
      try {
        aktionen[name](daten);
        if (id !== null) stand.erledigt = [...stand.erledigt, id].slice(-MERKEN);
        speicher.setItem(SPIELSTAND, JSON.stringify(stand));
      } catch (e) {
        stand = JSON.parse(vorher);
        throw e instanceof DOMException ? new Error('Speichern im Browser nicht möglich') : e;
      }
      chancenCache = null;
    },

    // Alle Spielstände löschen (der Kopplungscode bleibt). Ein beschädigter Stand wird vorher als Kopie gesichert.
    neuerAbend() {
      if (defekt) speicher.setItem(SPIELSTAND + 'Defekt', roh);
      speicher.removeItem(SPIELSTAND);
      stand = leererStand();
      defekt = null;
      chancenCache = null;
    },

    // Was der Fernseher sieht. Während der Runde nur Namen und Säulenhöhe (höchstens 25), nie Summen.
    fernseherSicht() {
      const r = aktuelleRunde();
      const schnaps = stand.runden.reduce((n, x) => n + x.personen.reduce((m, p) => m + p.wuerfe.filter(istSchnaps).length, 0), 0);
      if (!r) return { runde: null, schnaps };
      const sicht = {
        runde: { nr: r.nr, art: r.art, beendet: r.beendet, gewinner: r.gewinner },
        wuerfe: r.personen.reduce((n, p) => n + p.wuerfe.length, 0),
        offen: Math.max(0, r.teilnehmer - r.personen.length),
        verlaengerung: r.personen.length > r.teilnehmer, // mehr Personen als geschätzt
        schnaps,
      };
      // Siegerehrung: die Gewinner, mindestens 15 Zeilen, mehr passt nicht auf den Fernseher. Die ganze Liste steht auf dem Handy.
      if (r.beendet) sicht.rangliste = rangliste(r).slice(0, Math.max(r.gewinner, 15)).map((e) => ({ ...e, gewinner: e.platz <= r.gewinner }));
      else {
        // Auf ganze Prozent abgerundet: 100 % steht nur da, wenn wirklich nichts mehr schiefgehen kann
        // Nur wer gerade auf einem Gewinnerplatz steht, nie mehr Säulen als Plätze (Gleichstand: der später Eingetragene fällt weg)
        // Unter der Säule alle Gewinnerplätze der Person: ab 3 Plätzen ohne Lücke „1–3“, sonst „1, 2“ oder „1, 3“
        const rl = rangliste(r);
        const plaetze = (id) => {
          const p = rl.filter((e) => e.id === id && e.platz <= r.gewinner).map((e) => e.platz);
          return p.length > 2 && p[p.length - 1] - p[0] === p.length - 1 ? `${p[0]}–${p[p.length - 1]}` : p.join(', ');
        };
        sicht.chancen = (chancenCache ??= platzChance(r)).filter((c) => c.platz <= r.gewinner).slice(0, Math.min(r.gewinner, 25)).map((c) => ({ name: c.name, platz: plaetze(c.id), chance: Math.floor(c.chance * 100 + 1e-9) / 100 }));
        const l = r.personen[r.personen.length - 1];
        const platz = l && rangliste(r).find((e) => e.id === l.id); // erster Eintrag der Person = bester Wurf
        sicht.zuletzt = l ? { name: l.name, platz: platz.platz } : null;
        sicht.infos = infos(r);
      }
      return sicht;
    },

    leiterSicht() {
      const r = aktuelleRunde();
      const namen = [...stand.namen].sort((a, b) => a.localeCompare(b, 'de'));
      // Vorrunde in ihrer Reihenfolge, für Namensvorschläge. Gelöschte Namen fehlen, vergessene Reihenfolge ist leer.
      const letzteReihenfolge = stand.vergessen === stand.runden.length - 1 ? []
        : (stand.runden[stand.runden.length - 2]?.personen ?? []).map((p) => p.name).filter(hatName);
      return { runde: r ?? null, namen, letzteReihenfolge, rangliste: r?.beendet ? rangliste(r) : null, defekt };
    },
  };
}

if (typeof module !== 'undefined') module.exports = { neuesSpiel };
