// Namensvorschläge ohne Anzeige. Höchstens 3 Namen.
// eingabe: bisher getippt; bekannteNamen: alle Namen des Abends; schonDran: Namen dieser Runde in Eintragereihenfolge;
// letzteReihenfolge: Namen der Vorrunde in ihrer Reihenfolge.
function vorschlaege(eingabe, bekannteNamen, schonDran, letzteReihenfolge) {
  const klein = (s) => s.toLowerCase();
  const dran = new Set(schonDran.map(klein));
  const frei = (n) => !dran.has(klein(n));
  const anfang = klein(eingabe.trim());

  if (anfang) return bekannteNamen.filter((n) => frei(n) && klein(n).startsWith(anfang)).slice(0, 3);

  // Leeres Feld: die nächsten aus der Vorrunde, nach der zuletzt eingetragenen Person (rundherum).
  const letzter = schonDran.length ? klein(schonDran[schonDran.length - 1]) : null;
  const pos = letzteReihenfolge.findIndex((n) => klein(n) === letzter);
  const rotiert = [...letzteReihenfolge.slice(pos + 1), ...letzteReihenfolge.slice(0, pos + 1)]; // pos -1: unverändert
  return rotiert.filter(frei).slice(0, 3);
}

if (typeof module !== 'undefined') module.exports = { vorschlaege };
