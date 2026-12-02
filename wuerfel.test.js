const test = require('node:test');
const assert = require('node:assert');
const { neuerWurf } = require('./wuerfel');

const teilTippen = (w, a, b, c) => { w.tippe(0, a); w.tippe(1, b); w.tippe(2, c); };

test('Antippen und Ändern', () => {
  const w = neuerWurf();
  assert.deepStrictEqual(w.augen, [null, null, null]);
  assert.strictEqual(w.angefangen, false);
  w.tippe(0, 3);
  w.tippe(0, 5); // anders tippen ändert
  assert.deepStrictEqual(w.augen, [5, null, null]);
  assert.strictEqual(w.angefangen, true);
  assert.strictEqual(w.teilVoll, false);
});

test('weiter geht erst bei vollem Teil', () => {
  const w = neuerWurf();
  w.tippe(0, 1); w.tippe(2, 1);
  assert.strictEqual(w.weiter(), null);
  assert.strictEqual(w.teil, 1);
  w.tippe(1, 1);
  assert.strictEqual(w.teilVoll, true);
  assert.strictEqual(w.weiter(), null);
  assert.strictEqual(w.teil, 2);
  assert.deepStrictEqual(w.augen, [null, null, null]);
});

test('Summe nach 9 Würfeln, danach Neuanfang', () => {
  const w = neuerWurf();
  teilTippen(w, 1, 2, 3); w.weiter();
  teilTippen(w, 4, 5, 6); w.weiter();
  teilTippen(w, 6, 6, 6);
  assert.strictEqual(w.weiter(), 39);
  assert.strictEqual(w.teil, 1);
  assert.strictEqual(w.angefangen, false);
  teilTippen(w, 1, 1, 1); w.weiter(); teilTippen(w, 1, 1, 1); w.weiter(); teilTippen(w, 1, 1, 1);
  assert.strictEqual(w.weiter(), 9);
});

test('Zurück aus angefangenem Teil 2 zeigt Teil 1 mit alten Zahlen', () => {
  const w = neuerWurf();
  teilTippen(w, 1, 2, 3); w.weiter();
  w.tippe(0, 6); // Teil 2 angefangen
  w.zurueck();
  assert.strictEqual(w.teil, 1);
  assert.deepStrictEqual(w.augen, [1, 2, 3]);
});

test('Zurück aus leerem Teil 3 zeigt Teil 2, Korrigieren wirkt auf die Summe', () => {
  const w = neuerWurf();
  teilTippen(w, 1, 2, 3); w.weiter();
  teilTippen(w, 4, 5, 6); w.weiter(); // jetzt Teil 3, leer
  w.zurueck();
  assert.strictEqual(w.teil, 2);
  assert.deepStrictEqual(w.augen, [4, 5, 6]);
  w.tippe(1, 1); // korrigieren
  w.weiter();
  teilTippen(w, 1, 1, 1);
  assert.strictEqual(w.weiter(), 20); // 1+2+3, 4+1+6, 1+1+1
});

test('Zurück in Teil 1 löscht die Auswahl', () => {
  const w = neuerWurf();
  w.tippe(0, 4);
  w.zurueck();
  assert.strictEqual(w.teil, 1);
  assert.strictEqual(w.angefangen, false);
});

test('ungültige Eingaben werden abgelehnt', () => {
  const w = neuerWurf();
  assert.throws(() => w.tippe(3, 1));
  assert.throws(() => w.tippe(0, 0));
  assert.throws(() => w.tippe(0, 7));
  assert.throws(() => w.tippe(0, 1.5));
});
