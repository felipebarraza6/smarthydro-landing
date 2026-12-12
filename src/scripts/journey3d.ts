import { loadSite, webglOK, onFirstInteraction } from '../three/load';
import type { Viewer } from '../three/site';

/** Recorrido en 3D real (three.js). Si no hay WebGL o hay movimiento reducido, queda la escena SVG. */
export function initJourney3D() {
  const root = document.querySelector<HTMLElement>('.jr');
  if (!root || !webglOK()) return;
  const host = root.querySelector<HTMLElement>('.jr__3d')!;
  const ids: string[] = JSON.parse(host.dataset.steps!);
  const btnEx = root.querySelector<HTMLButtonElement>('[data-v3d="explode"]')!;
  let viewer: Viewer | null = null;
  let current = 0;
  const apply = (instant = false) => {
    if (!viewer) return;
    viewer.focus(ids[current], instant);
    viewer.setHighlight(current === 0 ? [] : [ids[current]]);
    // Ikolu y DGA solo en la vista general y en su parada, para que no tapen los acercamientos.
    viewer.show('senal', current === 0 || ids[current] === 'senal');
  };
  window.addEventListener('journey:step', (e) => { current = (e as CustomEvent<number>).detail; apply(); });
  const io = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    try {
      const m = await loadSite();
      viewer = m.createViewer(host, { mode: 'recorrido', steps: ids, shiftX: 0.13, shiftY: 0.05 });
      viewer.onPick((id) => { const i = ids.indexOf(id); if (i >= 0) window.dispatchEvent(new CustomEvent('journey:go', { detail: i })); });
      apply(true);
      await viewer.firstFrame();
      root.classList.add('is-3d');
    } catch { /* se mantiene el SVG */ }
  }, { rootMargin: '500px 0px' });
  onFirstInteraction(() => io.observe(root));
  root.querySelectorAll<HTMLButtonElement>('[data-v3d]').forEach((b) => b.addEventListener('click', () => {
    if (!viewer) return;
    const a = b.dataset.v3d;
    if (a === 'explode') {
      const on = !viewer.isExploded();
      viewer.setExploded(on);
      btnEx.setAttribute('aria-pressed', String(on));
      btnEx.textContent = on ? 'Armar' : 'Desarmar';
    }
    if (a === 'reset') apply();
    if (a === 'reset') viewer.reset();
    if (a === 'in') viewer.zoom(0.8);
    if (a === 'out') viewer.zoom(1.25);
  }));
}
