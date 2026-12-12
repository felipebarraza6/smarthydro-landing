import { loadSite, webglOK, onFirstInteraction } from '../three/load';

/** Transmisión en 3D: la red elegida muestra su camino; sin WebGL queda el SVG. */
export function initTx3D() {
  const root = document.querySelector<HTMLElement>('.tx');
  if (!root || !webglOK()) return;
  const stage = root.querySelector<HTMLElement>('.tx__stage')!;
  const modes = ['celular', 'local', 'satelite'];
  const io = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    try {
      const host = document.createElement('div'); host.className = 'tx__3d'; stage.appendChild(host);
      const m = await loadSite();
      const v = m.createViewer(host, { mode: 'tx' });
      const apply = () => modes.forEach((id) => v.show('m-' + id, id === root.dataset.mode));
      apply();
      new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-mode'] });
      await v.firstFrame();
      stage.classList.add('is-3d');
    } catch { /* se mantiene el SVG */ }
  }, { rootMargin: '500px 0px' });
  onFirstInteraction(() => io.observe(root));
}
