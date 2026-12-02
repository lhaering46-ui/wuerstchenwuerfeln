// Gemeinsam für Laptop und Handy: Bildschirm anlassen und Vollbild.
let sperre;
async function wachBleiben() {
  try { sperre = await navigator.wakeLock.request('screen'); } catch {} // nicht überall verfügbar
}
wachBleiben();
// Die Sperre geht beim Verlassen der Seite verloren, darum neu holen.
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && wachBleiben());

async function vollbild(hochkant) {
  try {
    await document.documentElement.requestFullscreen();
    if (hochkant) await screen.orientation.lock('portrait'); // geht nur im Vollbild, Android Chrome
  } catch {}
}
