// Spielregeln: Rangliste, Schnapszahl, Gewinnchance.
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

// Schwächste Summe, die bei diesen Häufigkeiten noch einen Gewinnerplatz hat.
function grenze(art, haeufigkeit, gewinner) {
  let gezaehlt = 0;
  for (let i = 0; i <= MAX - MIN; i++) {
    const summe = art === 'hoch' ? MAX - i : MIN + i;
    gezaehlt += haeufigkeit[summe - MIN];
    if (gezaehlt >= gewinner) return summe;
  }
  return art === 'hoch' ? MIN : MAX; // weniger Würfe als Gewinnerplätze: alle gewinnen
}

// Geschätzt: Wer noch fehlt, würfelt so oft wie bisher im Schnitt.
// mindestensEiner: Es fehlt immer noch eine Person (Verlängerung ist möglich), erst der Spielleiter beendet die Runde.
function fehlendeWuerfe(runde, mindestensEiner = false) {
  const { personen } = runde;
  const wuerfeBisher = personen.reduce((n, p) => n + p.wuerfe.length, 0);
  const offen = Math.max(mindestensEiner ? 1 : 0, runde.teilnehmer - personen.length);
  return Math.round((offen * wuerfeBisher) / personen.length);
}

// Für jede Person: Anteil der Durchläufe, in denen sie einen Gewinnerplatz hat.
// Die Spieler, die noch fehlen, würfeln zufällig, und zwar so oft wie bisher im Schnitt.
function gewinnchance(runde, durchlaeufe = 2000) {
  const { art, personen } = runde;
  if (personen.length === 0) return [];
  const neueWuerfe = fehlendeWuerfe(runde);

  const fest = new Array(MAX - MIN + 1).fill(0);
  personen.forEach((p) => p.wuerfe.forEach((s) => fest[s - MIN]++));
  const bester = personen.map((p) => p.wuerfe.reduce((a, b) => (besser(art, a, b) ? a : b)));

  const treffer = new Array(personen.length).fill(0);
  const laeufe = neueWuerfe === 0 ? 1 : durchlaeufe; // nichts mehr offen: Ergebnis steht fest
  for (let l = 0; l < laeufe; l++) {
    const h = fest.slice();
    for (let w = 0; w < neueWuerfe; w++) h[zufallsWurf() - MIN]++;
    const g = grenze(art, h, runde.gewinner);
    bester.forEach((b, i) => {
      if (b === g || besser(art, b, g)) treffer[i]++;
    });
  }
  return personen
    .map((p, i) => ({ name: p.name, chance: treffer[i] / laeufe }))
    .sort((a, b) => b.chance - a.chance);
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

if (typeof module !== 'undefined') module.exports = { MIN, MAX, istSchnaps, rangliste, gewinnchance, platzChance }; // Node-Test; im Browser sind die Namen global
