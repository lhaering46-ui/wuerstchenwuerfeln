const test = require('node:test');
const assert = require('node:assert');
const { vorschlaege } = require('./namen');

const alle = ['Anna', 'Anna-Lena', 'Anton', 'Arne', 'Bernd', 'Ömer'];

test('Anfangsbuchstaben, groß und klein egal, höchstens 3', () => {
  assert.deepStrictEqual(vorschlaege('an', alle, [], []), ['Anna', 'Anna-Lena', 'Anton']);
  assert.deepStrictEqual(vorschlaege('BE', alle, [], []), ['Bernd']);
  assert.deepStrictEqual(vorschlaege('ö', alle, [], []), ['Ömer']);
  assert.deepStrictEqual(vorschlaege('xyz', alle, [], []), []);
});

test('wer schon dran war, fehlt', () => {
  assert.deepStrictEqual(vorschlaege('an', alle, ['anna'], []), ['Anna-Lena', 'Anton']);
});

test('leeres Feld: Reihenfolge der Vorrunde, nach der zuletzt eingetragenen Person', () => {
  const vorrunde = ['Eva', 'Bernd', 'Anna', 'Arne', 'Ömer'];
  assert.deepStrictEqual(vorschlaege('', alle, [], vorrunde), ['Eva', 'Bernd', 'Anna']);
  assert.deepStrictEqual(vorschlaege('', alle, ['Eva', 'Bernd'], vorrunde), ['Anna', 'Arne', 'Ömer']);
  assert.deepStrictEqual(vorschlaege(' ', alle, ['Eva', 'Bernd'], vorrunde), ['Anna', 'Arne', 'Ömer']);
});

test('leeres Feld: Wer schon dran war, wird übersprungen; am Ende geht es von vorn weiter', () => {
  const vorrunde = ['Eva', 'Bernd', 'Anna', 'Arne'];
  assert.deepStrictEqual(vorschlaege('', alle, ['Bernd', 'Eva', 'Anna'], vorrunde), ['Arne']);
  assert.deepStrictEqual(vorschlaege('', alle, ['Eva', 'Arne'], vorrunde), ['Bernd', 'Anna']);
});

test('leeres Feld: letzte Person nicht in der Vorrunde → ab dem Anfang; ohne Vorrunde nichts', () => {
  assert.deepStrictEqual(vorschlaege('', alle, ['Neu'], ['Eva', 'Bernd']), ['Eva', 'Bernd']);
  assert.deepStrictEqual(vorschlaege('', alle, ['Eva'], []), []);
});
