// Würfel-Eingabe ohne Anzeige: ein 50-ct-Wurf = 3 Teile mit je 3 Würfeln. Ergebnis ist die Summe (9–54).
// Die Seite ruft nach einem vollen Teil (mit kurzer Pause) weiter() auf, die Logik kennt keine Zeit.
function neuerWurf() {
  let teil = 1; // 1..3
  let teile = [[], [], []]; // gewählte Augen je Teil, Index = Würfel-Reihe 0..2 (Lücken möglich)

  const aktuell = () => teile[teil - 1];
  const voll = () => [0, 1, 2].every((r) => aktuell()[r] !== undefined);

  return {
    get teil() { return teil; },
    get augen() { return [0, 1, 2].map((r) => aktuell()[r] ?? null); },
    get teilVoll() { return voll(); },
    // Es wurde schon etwas gewählt (auch in früheren Teilen).
    get angefangen() { return teil > 1 || aktuell().some((a) => a !== undefined); },

    // Wählt die Zahl einer Reihe; anders tippen ändert sie.
    tippe(reihe, zahl) {
      if (!Number.isInteger(reihe) || reihe < 0 || reihe > 2) throw new Error('Reihe 0–2');
      if (!Number.isInteger(zahl) || zahl < 1 || zahl > 6) throw new Error('Zahl 1–6');
      aktuell()[reihe] = zahl;
    },
    // Schließt einen vollen Teil ab. Nach Teil 3 kommt die Summe heraus und der nächste Wurf beginnt; sonst null.
    weiter() {
      if (!voll()) return null;
      if (teil < 3) { teil++; return null; }
      const summe = teile.flat().reduce((s, a) => s + a, 0);
      teil = 1;
      teile = [[], [], []];
      return summe;
    },
    // Geht einen Teil zurück (mit den alten Zahlen); in Teil 1 werden die gewählten Zahlen gelöscht.
    zurueck() {
      teile[teil - 1] = [];
      if (teil > 1) teil--;
    },
  };
}

if (typeof module !== 'undefined') module.exports = { neuerWurf };
