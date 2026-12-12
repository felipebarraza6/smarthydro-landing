/** Cargador único de la escena 3D: three.js se descarga una sola vez y lo comparten el hero y el recorrido. */
let mod: Promise<typeof import('./site')> | null = null;
export const loadSite = () => (mod ??= import('./site'));

export function webglOK() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

/** Ejecuta cb con la primera interacción real (puntero, toque, teclado o scroll), así three.js nunca compite con la carga inicial. */
export function onFirstInteraction(cb: () => void) {
  const evs = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'];
  let done = false;
  const go = () => { if (done) return; done = true; evs.forEach((ev) => window.removeEventListener(ev, go)); cb(); };
  evs.forEach((ev) => window.addEventListener(ev, go, { passive: true }));
}
