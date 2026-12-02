const test = require('node:test');
const assert = require('node:assert');
const { istSchnaps, rangliste, gewinnchance, platzChance } = require('./logik');

const runde = (art, personen, teilnehmer = personen.length, gewinner = 3) => ({
  art, teilnehmer, gewinner,
  personen: personen.map(([name, ...wuerfe], i) => ({ id: i, name, wuerfe })),
});

test('Schnapszahlen', () => {
  assert.deepStrictEqual([9, 10, 11, 22, 33, 44, 45, 54].filter(istSchnaps), [11, 22, 33, 44]);
});

test('Rangliste Hoch: höchste vorn, gleiche Summe gleicher Platz', () => {
  const r = rangliste(runde('hoch', [['Anna', 30, 40], ['Ben', 40], ['Cem', 20]]));
  assert.deepStrictEqual(r.map((e) => [e.platz, e.summe]), [[1, 40], [1, 40], [3, 30], [4, 20]]);
});

test('Rangliste Tief: niedrigste vorn', () => {
  const r = rangliste(runde('tief', [['Anna', 30], ['Ben', 12]]));
  assert.deepStrictEqual(r.map((e) => e.name), ['Ben', 'Anna']);
});

test('Niemand mehr offen: feste Gewinner 1, alle anderen 0', () => {
  const c = gewinnchance(runde('hoch', [['A', 50], ['B', 40], ['C', 30, 45], ['D', 20], ['E', 10]], 5, 3));
  const nach = Object.fromEntries(c.map((e) => [e.name, e.chance]));
  assert.deepStrictEqual(nach, { A: 1, C: 1, B: 1, D: 0, E: 0 });
});

test('Gleichstand an der Grenze zählt als Gewinnerplatz', () => {
  const c = gewinnchance(runde('tief', [['A', 10], ['B', 20], ['C', 20]], 3, 2));
  assert.ok(c.every((e) => e.chance === 1));
});

test('Noch viele offen: Bestwert hat mehr Chance als schwacher Wurf', () => {
  const c = gewinnchance(runde('hoch', [['Gut', 50], ['Schwach', 20]], 40, 3));
  const nach = Object.fromEntries(c.map((e) => [e.name, e.chance]));
  assert.ok(nach.Gut > 0.9 && nach.Schwach < 0.05, JSON.stringify(nach));
});

test('platzChance: auch wenn alle geschätzten Personen dran waren, fehlt noch eine (nie 100 % außer bei der besten möglichen Summe)', () => {
  const c = platzChance(runde('hoch', [['A', 50], ['B', 20]]));
  assert.ok(c[0].chance < 1 && c[0].chance > 0.99 && c[1].chance < 0.02, JSON.stringify(c));
  // Verlängerung (mehr Personen als geschätzt): ebenfalls genau eine weitere Person angenommen
  const v = platzChance(runde('hoch', [['A', 50], ['B', 20], ['C', 30]], 2));
  assert.strictEqual(v[0].chance, c[0].chance);
});

test('platzChance: höchste Summe (54) bei Hoch und niedrigste (9) bei Tief: 1, auch mit Würfen offen', () => {
  assert.strictEqual(platzChance(runde('hoch', [['A', 54]], 20))[0].chance, 1);
  assert.strictEqual(platzChance(runde('tief', [['A', 9]], 20))[0].chance, 1);
});

test('platzChance: Hoch, 44 mit 12 fehlenden Würfen etwa 0,946, Tief spiegelverkehrt (Summe 54 - s + 9)', () => {
  const hoch = platzChance(runde('hoch', [['A', 44]], 13))[0].chance;
  const tief = platzChance(runde('tief', [['A', 19]], 13))[0].chance;
  assert.ok(Math.abs(hoch - 0.946) < 0.005, hoch);
  assert.ok(Math.abs(hoch - tief) < 1e-12);
});

test('platzChance: sortiert nach Platz, Gleichstand in Eintragsreihenfolge und gleiche Chance', () => {
  const c = platzChance(runde('hoch', [['A', 30], ['B', 40], ['C', 40, 20], ['D', 35]], 8));
  assert.deepStrictEqual(c.map((e) => e.name), ['B', 'C', 'D', 'A']);
  assert.deepStrictEqual(c.map((e) => e.platz), [1, 1, 3, 4]); // B und C beide 40, D (35) hinter zwei Würfen, A (30) hinter drei
  assert.strictEqual(c[0].chance, c[1].chance);
  assert.ok(c[1].chance > c[2].chance && c[2].chance > c[3].chance);
  assert.deepStrictEqual(platzChance(runde('tief', [['A', 30], ['B', 12]])).map((e) => e.name), ['B', 'A']);
});

test('platzChance: noch keiner eingetragen: leer', () => {
  assert.deepStrictEqual(platzChance(runde('hoch', [], 10)), []);
});
