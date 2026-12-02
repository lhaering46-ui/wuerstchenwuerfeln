// Spielstand, Aktionen und Sichten. Läuft auf dem Handy; im Test mit einem Ersatz für localStorage.
// Im Browser müssen logik.js davor geladen sein.
const logik = typeof module !== 'undefined' ? require('./logik') : { MIN, MAX, istSchnaps, rangliste, gewinnchance, platzChance };

const SPIELSTAND = 'spielstand';
const ganzzahl = (x, von, bis) => Number.isInteger(x) && x >= von && x <= bis;

// speicher: etwas mit getItem/setItem/removeItem, im Browser localStorage.
function neuesSpiel(speicher) {
  const { MIN, MAX, istSchnaps, rangliste, platzChance } = logik;
  let stand = { runden: [], naechsteId: 1 };
  let defekt = null; // Meldung, wenn der gespeicherte Stand nicht lesbar ist. Dann wird nichts überschrieben.
  let chancenCache = null;

  const roh = speicher.getItem(SPIELSTAND);
  if (roh !== null) {
    try {
      stand = JSON.parse(roh);
      if (!Array.isArray(stand?.runden) || !Number.isInteger(stand.naechsteId)) throw new Error('falsche Form');
    } catch {
      stand = { runden: [], naechsteId: 1 };
      defekt = `Der gespeicherte Spielstand ist beschädigt. Er wurde nicht angerührt. „Neuer Spielabend" sichert eine Kopie und fängt neu an.`;
    }
  }
  const aktuelleRunde = () => stand.runden[stand.runden.length - 1];
  function laufendeRunde() {
    const r = aktuelleRunde();
    if (!r || r.beendet) throw new Error('Es läuft keine Runde');
    return r;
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
      name = typeof name === 'string' ? name.trim() : '';
      if (name.length < 1 || name.length > 40) throw new Error('Name fehlt oder ist zu lang');
      if (!Array.isArray(wuerfe) || wuerfe.length < 1 || wuerfe.length > 100) throw new Error('Mindestens ein Wurf nötig');
      if (!wuerfe.every((s) => ganzzahl(s, MIN, MAX))) throw new Error(`Summen müssen zwischen ${MIN} und ${MAX} liegen`);
      r.personen.push({ id: stand.naechsteId++, name, wuerfe });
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

  return {
    // Wirft einen Fehler mit Text für den Spielleiter. Bei Fehler bleibt der Stand wie er war.
    aktion(name, daten = {}) {
      if (defekt) throw new Error('Spielstand beschädigt, siehe Meldung oben');
      if (!Object.hasOwn(aktionen, name)) throw new Error('Unbekannte Aktion');
      const vorher = JSON.stringify(stand);
      try {
        aktionen[name](daten);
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
      stand = { runden: [], naechsteId: 1 };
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
      // Siegerehrung: höchstens 15 Zeilen, mehr passt nicht auf den Fernseher. Die ganze Liste steht auf dem Handy.
      if (r.beendet) sicht.rangliste = rangliste(r).filter((e) => e.platz <= Math.max(r.gewinner, 15)).map((e) => ({ ...e, gewinner: e.platz <= r.gewinner }));
      else {
        // Auf ganze Prozent abgerundet: 100 % steht nur da, wenn wirklich nichts mehr schiefgehen kann
        sicht.chancen = (chancenCache ??= platzChance(r)).slice(0, 25).map((c) => ({ name: c.name, platz: c.platz, chance: Math.floor(c.chance * 100 + 1e-9) / 100 }));
        const l = r.personen[r.personen.length - 1];
        const platz = l && rangliste(r).find((e) => e.name === l.name && l.wuerfe.includes(e.summe)); // bester Wurf steht in der Rangliste vor den anderen
        sicht.zuletzt = l ? { name: l.name, platz: platz.platz } : null;
      }
      return sicht;
    },

    leiterSicht() {
      const r = aktuelleRunde();
      const namen = [...new Set(stand.runden.flatMap((x) => x.personen.map((p) => p.name)))].sort((a, b) => a.localeCompare(b, 'de'));
      const letzteReihenfolge = (stand.runden[stand.runden.length - 2]?.personen ?? []).map((p) => p.name); // Vorrunde, für Namensvorschläge
      return { runde: r ?? null, namen, letzteReihenfolge, rangliste: r?.beendet ? rangliste(r) : null, defekt };
    },
  };
}

if (typeof module !== 'undefined') module.exports = { neuesSpiel };
