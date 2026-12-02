// Spielregeln: Rangliste, Schnapszahl, Chance, den Platz zu halten.
// Eine Runde sieht so aus: { art: 'hoch'|'tief', teilnehmer, gewinner, personen: [{ id, name, wuerfe: [Summe, ...] }] }

const MIN = 9, MAX = 54; // 9 Würfel: 9×1 bis 9×6

const istSchnaps = (summe) => summe % 11 === 0; // im Bereich 9–54: 11, 22, 33, 44

// Ist a besser als b?
const besser = (art, a, b) => (art === 'hoch' ? a > b : a < b);

// Alle Würfe einzeln, sortiert, mit Platz. Gleiche Summe = gleicher Platz.
function rangliste(runde) {
  const liste = runde.personen.flatMap((p) => p.wuerfe.map((summe) => ({ name: p.name, summe })));
  liste.sort((a, b) => (runde.art === 'hoch' ? b.summe - a.summe : a.summe - b.summe));
  liste.forEach((e, i) => {
    e.platz = i > 0 && liste[i - 1].summe === e.summe ? liste[i - 1].platz : i + 1;
  });
  return liste;
}

function zufallsWurf() {
  let s = 0;
  for (let i = 0; i < 9; i++) s += 1 + Math.floor(Math.random() * 6);
  return s;
}

// Geschätzt: Wer noch fehlt, würfelt so oft wie bisher im Schnitt.
// mindestensEiner: Es fehlt immer noch eine Person (Verlängerung ist möglich), erst der Spielleiter beendet die Runde.
function fehlendeWuerfe(runde, mindestensEiner = false) {
  const { personen } = runde;
  const wuerfeBisher = personen.reduce((n, p) => n + p.wuerfe.length, 0);
  const offen = Math.max(mindestensEiner ? 1 : 0, runde.teilnehmer - personen.length);
  return Math.round((offen * wuerfeBisher) / personen.length);
}

// Chance, dass ein neuer Wurf (9 Würfel) die Summe s nicht schlägt (gleiche Summe schlägt nicht). Verteilung einmal berechnet.
let summenAnzahl = null;
function nichtGeschlagen(art, s) {
  if (!summenAnzahl) {
    let a = [1]; // a[k] = Möglichkeiten für Augensumme k mit den bisher gewürfelten Würfeln
    for (let w = 0; w < 9; w++) {
      const b = new Array(a.length + 6).fill(0);
      a.forEach((n, k) => { for (let f = 1; f <= 6; f++) b[k + f] += n; });
      a = b;
    }
    summenAnzahl = a;
  }
  let n = 0;
  summenAnzahl.forEach((c, k) => { if (art === 'hoch' ? k <= s : k >= s) n += c; });
  return n / 6 ** 9;
}

// Pro Person, sortiert nach Platz (bester Wurf zuerst, bei Gleichstand die Reihenfolge der Eintragung):
// Chance, den Platz bis zum Schluss zu halten = keiner der noch fehlenden Würfe landet darüber (mindestens eine Person fehlt noch). Ohne Zufall.
function platzChance(runde) {
  const { art, personen } = runde;
  if (personen.length === 0) return [];
  const m = fehlendeWuerfe(runde, true);
  const alle = personen.flatMap((p) => p.wuerfe);
  return personen
    .map((p) => ({ name: p.name, bester: p.wuerfe.reduce((a, b) => (besser(art, a, b) ? a : b)) }))
    .sort((a, b) => (art === 'hoch' ? b.bester - a.bester : a.bester - b.bester)) // sort ist stabil
    // platz wie in der Rangliste: alle Würfe zählen, gleiche Summe = gleicher Platz
    .map((p) => ({ name: p.name, chance: nichtGeschlagen(art, p.bester) ** m, platz: 1 + alle.filter((w) => besser(art, w, p.bester)).length }));
}

if (typeof module !== 'undefined') module.exports = { MIN, MAX, istSchnaps, rangliste, platzChance }; // Node-Test; im Browser sind die Namen global
