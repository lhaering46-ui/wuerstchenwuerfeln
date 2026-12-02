const test = require('node:test');
const assert = require('node:assert');
const { istSchnaps, rangliste, gewinnchance } = require('./logik');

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
