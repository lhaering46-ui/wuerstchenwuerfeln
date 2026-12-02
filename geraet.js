// Gemeinsam für Laptop und Handy: Bildschirm anlassen und Vollbild.
let sperre;
async function wachBleiben() {
  try { sperre = await navigator.wakeLock.request('screen'); } catch {} // nicht überall verfügbar
}
wachBleiben();
// Die Sperre geht beim Verlassen der Seite verloren, darum neu holen.
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && wachBleiben());

// hochkant = Handy: schaltet ein und aus. Der Laptop (false) schaltet nur ein, sonst würde jeder Klick auf die Tafel das Vollbild beenden.
async function vollbild(hochkant) {
  try {
    if (hochkant && document.fullscreenElement) return await document.exitFullscreen();
    await document.documentElement.requestFullscreen();
    if (hochkant) await screen.orientation.lock('portrait'); // geht nur im Vollbild, Android Chrome
  } catch {}
}
// Beschriftung des Handy-Knopfs, auch wenn man das Vollbild mit der Zurück-Taste verlässt. Am Laptop gibt es den Knopf nicht.
document.addEventListener('fullscreenchange', () => {
  const k = document.getElementById('vollbild');
  if (k) k.textContent = document.fullscreenElement ? 'Vollbild aus' : 'Vollbild';
});
