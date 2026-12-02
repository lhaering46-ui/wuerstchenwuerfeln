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
  assert.deepStrictEqual(Object.keys(sicht).sort(), ['chancen', 'offen', 'runde', 'schnaps', 'verlaengerung', 'wuerfe', 'zuletzt']);
  assert.deepStrictEqual(Object.keys(sicht.runde).sort(), ['art', 'beendet', 'gewinner', 'nr']);
  assert.deepStrictEqual(Object.keys(sicht.chancen[0]).sort(), ['chance', 'name', 'platz']);
  assert.deepStrictEqual(Object.keys(sicht.zuletzt).sort(), ['name', 'platz']); // keine Summe
  assert.strictEqual(sicht.wuerfe, 2);
});

test('Fernseher-Sicht: zuletzt = zuletzt eingetragene Person mit ihrem Platz (Gleichstand = gleicher Platz)', () => {
  const s = neuesSpiel(speicher());
  runde(s);
  assert.strictEqual(s.fernseherSicht().zuletzt, null);
  s.aktion('person', { name: 'Anna', wuerfe: [40] });
  s.aktion('person', { name: 'Ben', wuerfe: [30, 45] });
  assert.deepStrictEqual(s.fernseherSicht().zuletzt, { name: 'Ben', platz: 1 });
  s.aktion('person', { name: 'Cem', wuerfe: [40] });
  assert.deepStrictEqual(s.fernseherSicht().zuletzt, { name: 'Cem', platz: 2 });
  s.aktion('person', { name: 'Dora', wuerfe: [20] });
  assert.deepStrictEqual(s.fernseherSicht().zuletzt, { name: 'Dora', platz: 5 });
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
  runde(s);
  for (let i = 1; i <= 30; i++) s.aktion('person', { name: 'P' + i, wuerfe: [20 + (i % 30)] });
  assert.strictEqual(s.fernseherSicht().chancen.length, 25);
});

test('Schnaps wird gezählt, ohne Namen', () => {
  const s = neuesSpiel(speicher());
  runde(s);
  s.aktion('person', { name: 'Ben', wuerfe: [22, 40, 33] });
  assert.strictEqual(s.fernseherSicht().schnaps, 2);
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
