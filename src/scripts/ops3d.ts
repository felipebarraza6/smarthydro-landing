import { loadSite, webglOK, onFirstInteraction } from '../three/load';

/** Operación y SLA en 3D: la baliza, el flujo y la camioneta siguen la fase del caso; sin WebGL queda el SVG. */
export function initOps3D() {
  const root = document.querySelector<HTMLElement>('.ops');
  if (!root || !webglOK()) return;
  const stage = root.querySelector<HTMLElement>('.ops__stage')!;
  const io = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    try {
      const host = document.createElement('div'); host.className = 'ops__3d'; stage.prepend(host);
      const m = await loadSite();
      const v = m.createViewer(host, { mode: 'ops' });
      const apply = () => {
        const ph = root.dataset.phase || 'ok';
        v.set('phase', ph);
        v.set('flow', root.dataset.case === 'corte' && ph !== 'ok' && ph !== 'done' ? '0' : '1');
      };
      apply();
      new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-phase', 'data-case'] });
      await v.firstFrame();
      stage.classList.add('is-3d');
    } catch { /* se mantiene el SVG */ }
  }, { rootMargin: '500px 0px' });
  onFirstInteraction(() => io.observe(root));
}
