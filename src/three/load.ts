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
