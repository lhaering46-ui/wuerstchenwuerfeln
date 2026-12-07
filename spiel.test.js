const test = require('node:test');
const assert = require('node:assert');
const { neuesSpiel } = require('./spiel');

// Ersatz für localStorage
const speicher = (start = {}) => {
  const m = new Map(Object.entries(start));
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const runde = (s, art = 'hoch') => s.aktion('neueRunde', { art, teilnehmer: 10, gewinner: 3 });

test('Fernseher-Sicht während der Runde: nur Namen und Balken, keine Summen', () => {
  const s = neuesSpiel(speicher());
  runde(s);
  s.aktion('person', { name: 'Anna', wuerfe: [51, 37] });
  const sicht = s.fernseherSicht();
  assert.deepStrictEqual(Object.keys(sicht).sort(), ['chancen', 'infos', 'offen', 'runde', 'schnaps', 'verlaengerung', 'wuerfe', 'zuletzt']);
  assert.deepStrictEqual(Object.keys(sicht.runde).sort(), ['art', 'beendet', 'gewinner', 'nr']);
  assert.deepStrictEqual(Object.keys(sicht.chancen[0]).sort(), ['chance', 'name', 'platz']);
  assert.deepStrictEqual(Object.keys(sicht.zuletzt).sort(), ['name', 'platz']); // keine Summe
  assert.strictEqual(sicht.wuerfe, 2);
});

test('Fernseher-Sicht: zuletzt = zuletzt eingetragene Person mit ihrem Platz (Gleichstand: der früher Eingetragene vorn)', () => {
  const s = neuesSpiel(speicher());
  runde(s);
  assert.strictEqual(s.fernseherSicht().zuletzt, null);
  s.aktion('person', { name: 'Anna', wuerfe: [40] });
  s.aktion('person', { name: 'Ben', wuerfe: [30, 45] });
  assert.deepStrictEqual(s.fernseherSicht().zuletzt, { name: 'Ben', platz: 1 });
  s.aktion('person', { name: 'Cem', wuerfe: [40] });
  assert.deepStrictEqual(s.fernseherSicht().zuletzt, { name: 'Cem', platz: 3 }); // Ben (45), Anna (40), Cem (40)
  s.aktion('person', { name: 'Dora', wuerfe: [20] });
  assert.deepStrictEqual(s.fernseherSicht().zuletzt, { name: 'Dora', platz: 5 });
  // zwei Personen mit gleichem Namen und gleicher Summe: die später eingetragene steht dahinter
  s.aktion('person', { name: 'Anna', wuerfe: [40] });
  assert.deepStrictEqual(s.fernseherSicht().zuletzt, { name: 'Anna', platz: 4 });
});

test('Fernseher-Sicht: Chancen sind abgerundete ganze Prozent, sortiert nach Platz', () => {
  const s = neuesSpiel(speicher());
  runde(s);
  s.aktion('person', { name: 'Anna', wuerfe: [30] });
  s.aktion('person', { name: 'Ben', wuerfe: [44] });
  const c = s.fernseherSicht().chancen;
  assert.deepStrictEqual(c.map((e) => e.name), ['Ben', 'Anna']);
  assert.ok(c.every((e) => Math.abs(e.chance * 100 - Math.round(e.chance * 100)) < 1e-9 && e.chance < 1));
});

test('Fernseher-Sicht: höchstens 25 Säulen', () => {
  const s = neuesSpiel(speicher());
  s.aktion('neueRunde', { art: 'hoch', teilnehmer: 40, gewinner: 30 });
  for (let i = 1; i <= 30; i++) s.aktion('person', { name: 'P' + i, wuerfe: [20 + i] });
  assert.strictEqual(s.fernseherSicht().chancen.length, 25);
});

test('Fernseher-Sicht: nur Gewinnerplätze, nie mehr Säulen als Plätze', () => {
  const namen = (wuerfe) => {
    const s = neuesSpiel(speicher());
    runde(s); // 3 Gewinnerplätze
    for (const [name, w] of wuerfe) s.aktion('person', { name, wuerfe: w });
    return s.fernseherSicht().chancen.map((c) => c.name);
  };
  assert.deepStrictEqual(namen([['A', [30]], ['B', [40]], ['C', [35]], ['D', [20]], ['E', [45]]]), ['E', 'B', 'C']);
  // Anna belegt Platz 1 und 2, Ben Platz 3, Cem (Platz 4) fehlt
  assert.deepStrictEqual(namen([['Anna', [50, 48]], ['Ben', [40]], ['Cem', [30]]]), ['Anna', 'Ben']);
  // Gleichstand auf Platz 3: der früher Eingetragene bleibt
  assert.deepStrictEqual(namen([['A', [50]], ['B', [45]], ['C', [40]], ['D', [40]]]), ['A', 'B', 'C']);
});

test('Fernseher-Sicht: unter der Säule stehen alle Gewinnerplätze der Person', () => {
  const plaetze = (wuerfe) => {
    const s = neuesSpiel(speicher());
    runde(s); // 3 Gewinnerplätze
    for (const [name, w] of wuerfe) s.aktion('person', { name, wuerfe: w });
    return s.fernseherSicht().chancen.map((c) => c.name + ' ' + c.platz);
  };
  assert.deepStrictEqual(plaetze([['Anna', [50, 48, 46]], ['Ben', [40]]]), ['Anna 1–3']);
  assert.deepStrictEqual(plaetze([['Anna', [50, 30]], ['Ben', [40]]]), ['Anna 1, 3', 'Ben 2']);
  assert.deepStrictEqual(plaetze([['Anna', [50, 48]], ['Ben', [40]]]), ['Anna 1, 2', 'Ben 3']);
});

test('Schnaps wird gezählt, ohne Namen', () => {
  const s = neuesSpiel(speicher());
  runde(s);
  s.aktion('person', { name: 'Ben', wuerfe: [22, 40, 33] });
  assert.strictEqual(s.fernseherSicht().schnaps, 2);
});

test('Infos fürs Fenster: Zahlen des Abends, Schnaps-Zähler gesamt und in dieser Runde, Einzahl', () => {
  const s = neuesSpiel(speicher());
  runde(s);
  s.aktion('person', { name: 'Ben', wuerfe: [22] });
  assert.deepStrictEqual(s.fernseherSicht().infos, ['1 Schnapszahl heute Abend (1 in dieser Runde)', '1 Wurf heute Abend', '1 Person dabei']);
  s.aktion('person', { name: 'ben', wuerfe: [40, 33] }); // gleicher Name zählt einmal
  s.aktion('person', { name: 'Cem', wuerfe: [30] });
  s.aktion('neueRunde', { art: 'tief', teilnehmer: 10, gewinner: 3 });
  s.aktion('person', { name: 'Dora', wuerfe: [44, 20] });
  assert.deepStrictEqual(s.fernseherSicht().infos.slice(0, 3), ['3 Schnapszahlen heute Abend (1 in dieser Runde)', '6 Würfe heute Abend', '3 Leute dabei']);
});

test('Infos fürs Fenster: Rekorde nur aus beendeten Runden, bei Gleichstand der früher Eingetragene', () => {
  const s = neuesSpiel(speicher());
  runde(s);
  s.aktion('person', { name: 'Kai', wuerfe: [49, 14] });
  assert.strictEqual(s.fernseherSicht().infos.length, 3); // laufende Runde zählt nicht
  s.aktion('person', { name: 'Mia', wuerfe: [49, 14] });
  s.aktion('neueRunde', { art: 'tief', teilnehmer: 10, gewinner: 3 });
  s.aktion('person', { name: 'Ede', wuerfe: [54, 9] }); // laufende Runde 2: kein Rekord
  assert.deepStrictEqual(s.fernseherSicht().infos.slice(3), ['Höchster Wurf heute: 49 (Kai, Runde 1)', 'Niedrigster Wurf heute: 14 (Kai, Runde 1)']);
});

test('Siegerehrung nach „beenden“ enthält die Rangliste', () => {
  const s = neuesSpiel(speicher());
  runde(s, 'tief');
  s.aktion('person', { name: 'Cem', wuerfe: [20] });
  s.aktion('beenden');
  const sicht = s.fernseherSicht();
  assert.deepStrictEqual([sicht.rangliste[0].name, sicht.rangliste[0].gewinner], ['Cem', true]);
  assert.throws(() => s.aktion('person', { name: 'Spät', wuerfe: [20] }), /keine Runde/);
});

test('Siegerehrung: genau max(Gewinner, 15) Zeilen, jede Platznummer nur einmal', () => {
  const zeilen = (gewinner) => {
    const s = neuesSpiel(speicher());
    s.aktion('neueRunde', { art: 'hoch', teilnehmer: 40, gewinner });
    for (let i = 0; i < 30; i++) s.aktion('person', { name: 'P' + i, wuerfe: [30, 30] }); // lauter gleiche Summen
    s.aktion('beenden');
    return s.fernseherSicht().rangliste;
  };
  assert.deepStrictEqual(zeilen(3).map((e) => e.platz), Array.from({ length: 15 }, (_, i) => i + 1));
  assert.strictEqual(zeilen(20).length, 20);
});

test('Ungültige Eingabe: Fehler, Stand und Speicher bleiben', () => {
  const sp = speicher();
  const s = neuesSpiel(sp);
  runde(s);
  const gespeichert = sp.m.get('spielstand');
  assert.throws(() => s.aktion('person', { name: 'Dora', wuerfe: [55] }), /zwischen 9 und 54/);
  assert.throws(() => s.aktion('gibtsNicht'), /Unbekannte/);
  assert.strictEqual(sp.m.get('spielstand'), gespeichert);
  assert.strictEqual(s.leiterSicht().runde.personen.length, 0);
});

test('Nach Neuladen ist der Stand noch da; Neuer Abend löscht ihn', () => {
  const sp = speicher({ koppelCode: 'ABCD' });
  const s = neuesSpiel(sp);
  runde(s);
  s.aktion('person', { name: 'Eva', wuerfe: [30] });
  assert.strictEqual(neuesSpiel(sp).leiterSicht().runde.personen[0].name, 'Eva');
  s.neuerAbend();
  assert.strictEqual(neuesSpiel(sp).leiterSicht().runde, null);
  assert.strictEqual(sp.m.get('koppelCode'), 'ABCD'); // Kopplung bleibt
});

test('Beschädigter Stand wird nicht überschrieben, Neuer Abend sichert eine Kopie', () => {
  const sp = speicher({ spielstand: '{kaputt' });
  const s = neuesSpiel(sp);
  assert.match(s.leiterSicht().defekt, /beschädigt/);
  assert.throws(() => s.aktion('neueRunde', { art: 'hoch', teilnehmer: 5, gewinner: 1 }), /beschädigt/);
  assert.strictEqual(sp.m.get('spielstand'), '{kaputt');
  s.neuerAbend();
  assert.strictEqual(sp.m.get('spielstandDefekt'), '{kaputt');
  assert.strictEqual(s.leiterSicht().defekt, null);
  runde(s); // geht wieder
});

test('Speichern schlägt fehl: Stand wie vorher', () => {
  const sp = speicher();
  const s = neuesSpiel(sp);
  sp.setItem = () => { throw new DOMException('voll', 'QuotaExceededError'); };
  assert.throws(() => runde(s), /nicht möglich/);
  assert.strictEqual(s.leiterSicht().runde, null);
});

test('Leiter-Sicht: letzteReihenfolge ist die Vorrunde in ihrer Reihenfolge', () => {
  const s = neuesSpiel(speicher());
  runde(s);
  assert.deepStrictEqual(s.leiterSicht().letzteReihenfolge, []); // erste Runde: keine Vorrunde
  s.aktion('person', { name: 'Eva', wuerfe: [30] });
  s.aktion('person', { name: 'Ben', wuerfe: [31] });
  s.aktion('beenden');
  runde(s, 'tief');
  s.aktion('person', { name: 'Zoe', wuerfe: [32] });
  assert.deepStrictEqual(s.leiterSicht().letzteReihenfolge, ['Eva', 'Ben']);
});

test('Fernseher-Sicht: Verlängerung erst, wenn mehr Personen eingetragen sind als geschätzt; die Runde endet nie von selbst', () => {
  const s = neuesSpiel(speicher());
  s.aktion('neueRunde', { art: 'hoch', teilnehmer: 2, gewinner: 1 });
  s.aktion('person', { name: 'Anna', wuerfe: [50] });
  s.aktion('person', { name: 'Ben', wuerfe: [40] });
  let sicht = s.fernseherSicht();
  assert.deepStrictEqual([sicht.verlaengerung, sicht.runde.beendet, sicht.chancen.every((c) => c.chance < 1)], [false, false, true]);
  s.aktion('person', { name: 'Cem', wuerfe: [30] });
  sicht = s.fernseherSicht();
  assert.deepStrictEqual([sicht.verlaengerung, sicht.runde.beendet, sicht.offen], [true, false, 0]);
});

test('Namensliste: Name dazu, doppelt (egal ob groß oder klein), leer und zu lang werden abgelehnt', () => {
  const s = neuesSpiel(speicher());
  s.aktion('nameDazu', { name: '  Eva ' });
  s.aktion('nameDazu', { name: 'Ben' });
  assert.throws(() => s.aktion('nameDazu', { name: 'eva' }), /schon/);
  assert.throws(() => s.aktion('nameDazu', { name: '   ' }), /fehlt/);
  assert.throws(() => s.aktion('nameDazu', { name: 'x'.repeat(41) }), /zu lang/);
  assert.deepStrictEqual(s.leiterSicht().namen, ['Ben', 'Eva']);
});

test('Namensliste: gelöschter Name wird nicht mehr vorgeschlagen, auch nicht in der Reihenfolge der Vorrunde', () => {
  const sp = speicher();
  const s = neuesSpiel(sp);
  runde(s);
  s.aktion('person', { name: 'Eva', wuerfe: [30] });
  s.aktion('person', { name: 'Ben', wuerfe: [31] });
  s.aktion('beenden');
  runde(s);
  s.aktion('nameWeg', { name: 'Eva' });
  assert.deepStrictEqual(s.leiterSicht().namen, ['Ben']);
  assert.deepStrictEqual(s.leiterSicht().letzteReihenfolge, ['Ben']);
  assert.throws(() => s.aktion('nameWeg', { name: 'Eva' }), /nicht gefunden/);
  assert.deepStrictEqual(neuesSpiel(sp).leiterSicht().namen, ['Ben']); // gespeichert
  assert.strictEqual(s.leiterSicht().runde.nr, 2);
});

test('Namensliste: wer eingetragen wird, kommt von selbst in die Liste (ohne Doppelte)', () => {
  const s = neuesSpiel(speicher());
  s.aktion('nameDazu', { name: 'Eva' });
  runde(s);
  s.aktion('person', { name: 'eva', wuerfe: [30] });
  s.aktion('person', { name: 'Kai', wuerfe: [30] });
  assert.deepStrictEqual(s.leiterSicht().namen, ['Eva', 'Kai']);
});

test('Reihenfolge vergessen: leer bis zur nächsten Runde, dann gilt die gerade gespielte', () => {
  const s = neuesSpiel(speicher());
  runde(s);
  s.aktion('person', { name: 'Eva', wuerfe: [30] });
  s.aktion('beenden');
  runde(s);
  s.aktion('person', { name: 'Ben', wuerfe: [30] });
  assert.deepStrictEqual(s.leiterSicht().letzteReihenfolge, ['Eva']);
  s.aktion('reihenfolgeVergessen');
  assert.deepStrictEqual(s.leiterSicht().letzteReihenfolge, []);
  s.aktion('beenden');
  runde(s);
  assert.deepStrictEqual(s.leiterSicht().letzteReihenfolge, ['Ben']);
});

test('Reihenfolge vergessen zwischen zwei Runden gilt schon für die nächste Runde', () => {
  const s = neuesSpiel(speicher());
  runde(s);
  s.aktion('person', { name: 'Eva', wuerfe: [30] });
  s.aktion('beenden');
  s.aktion('reihenfolgeVergessen');
  runde(s);
  assert.deepStrictEqual(s.leiterSicht().letzteReihenfolge, []);
  assert.deepStrictEqual(s.leiterSicht().namen, ['Eva']); // die Namen bleiben
});

test('Alter Spielstand ohne Namensliste: Namen kommen aus den Runden', () => {
  const alt = { runden: [{ nr: 1, art: 'hoch', teilnehmer: 5, gewinner: 1, beendet: false, personen: [{ id: 1, name: 'Eva', wuerfe: [30] }, { id: 2, name: 'Ben', wuerfe: [31] }] }], naechsteId: 3 };
  const s = neuesSpiel(speicher({ spielstand: JSON.stringify(alt) }));
  assert.deepStrictEqual(s.leiterSicht().namen, ['Ben', 'Eva']);
  s.aktion('nameWeg', { name: 'Ben' });
  assert.deepStrictEqual(s.leiterSicht().namen, ['Eva']);
});

test('Aktion mit Nummer: doppelt geschickt zählt nur einmal, auch nach Neuladen', () => {
  const sp = speicher();
  let s = neuesSpiel(sp);
  runde(s);
  s.aktion('person', { name: 'Anna', wuerfe: [40] }, 'h1-1');
  s.aktion('person', { name: 'Anna', wuerfe: [40] }, 'h1-1'); // Wiederholung nach Verbindungsabbruch
  assert.strictEqual(s.leiterSicht().runde.personen.length, 1);
  s = neuesSpiel(sp); // Laptop neu geladen
  s.aktion('person', { name: 'Anna', wuerfe: [40] }, 'h1-1');
  assert.strictEqual(s.leiterSicht().runde.personen.length, 1);
  s.aktion('person', { name: 'Ben', wuerfe: [30] }, 'h1-2'); // neue Nummer zählt
  assert.strictEqual(s.leiterSicht().runde.personen.length, 2);
});

test('Aktion mit Nummer: Fehlschlag wird nicht gemerkt, alte Stände ohne erledigt laden', () => {
  const sp = speicher();
  const s = neuesSpiel(sp);
  assert.throws(() => s.aktion('person', { name: 'Anna', wuerfe: [40] }, 'x1'), /keine Runde/); // noch keine Runde
  runde(s);
  s.aktion('person', { name: 'Anna', wuerfe: [40] }, 'x1'); // gleiche Nummer klappt jetzt, weil der Fehlschlag nicht zählte
  assert.strictEqual(s.leiterSicht().runde.personen.length, 1);
  const alt = JSON.parse(sp.getItem('spielstand'));
  delete alt.erledigt;
  const s2 = neuesSpiel(speicher({ spielstand: JSON.stringify(alt) }));
  s2.aktion('person', { name: 'Ben', wuerfe: [30] }, 'y1');
  assert.strictEqual(s2.leiterSicht().runde.personen.length, 2);
});

test('Neuer Abend leert die erledigten Nummern', () => {
  const s = neuesSpiel(speicher());
  runde(s);
  s.aktion('person', { name: 'Anna', wuerfe: [40] }, 'n1');
  s.neuerAbend();
  runde(s);
  s.aktion('person', { name: 'Anna', wuerfe: [40] }, 'n1');
  assert.strictEqual(s.leiterSicht().runde.personen.length, 1);
});
