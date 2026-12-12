import { loadSite, webglOK, onFirstInteraction } from '../three/load';
import type { Viewer } from '../three/site';

/** Desarme de equipos en 3D real. Reusa la lógica de scripts/equip.ts (fichas, lista y botones); sin WebGL queda el SVG. */
export function initEquip3D() {
  const root = document.querySelector<HTMLElement>('.equip');
  if (!root || !webglOK()) return;
  const viewers = new Map<string, Viewer>();
  let ready = false;
  const pending = new Set<string>();
  const current = (panel: HTMLElement) => panel.querySelector<HTMLElement>('[data-pick][aria-current="true"]')?.dataset.pick;
  const ensure = async () => {
    if (!ready) return;
    const panel = root.querySelector<HTMLElement>('[data-panel]:not([hidden])');
    if (!panel) return;
    const kind = panel.dataset.panel as 'logger' | 'caudalimetro' | 'pozo';
    if (pending.has(kind)) return;
    let v = viewers.get(kind);
    if (!v) {
      pending.add(kind);
      const stage = panel.querySelector<HTMLElement>('.equip__stage')!;
      const host = document.createElement('div'); host.className = 'equip__3d'; stage.appendChild(host);
      const m = await loadSite();
      v = m.createViewer(host, { mode: 'equip', kind });
      viewers.set(kind, v);
      pending.delete(kind);
      v.onPick((id) => panel.querySelector<HTMLButtonElement>('[data-pick="' + id + '"]')?.click());
      await v.firstFrame();
      stage.classList.add('is-3d');
    }
    v.setExploded(root.classList.contains('is-exploded'));
    const c = current(panel); if (c) v.setHighlight([c]);
  };
  new MutationObserver(() => ensure()).observe(root, { attributes: true, attributeFilter: ['class'], subtree: false });
  root.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => new MutationObserver(() => ensure()).observe(p, { attributes: true, attributeFilter: ['hidden'] }));
  root.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-pick], [data-part]');
    if (!el) return;
    const v = viewers.get(root.querySelector<HTMLElement>('[data-panel]:not([hidden])')?.dataset.panel ?? '');
    v?.setHighlight([el.dataset.pick ?? el.dataset.part!]);
  });
  root.querySelector('.equip__turn')?.addEventListener('click', () => viewers.get(root.querySelector<HTMLElement>('[data-panel]:not([hidden])')?.dataset.panel ?? '')?.turn());
  const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; io.disconnect(); ready = true; ensure(); }, { rootMargin: '500px 0px' });
  onFirstInteraction(() => io.observe(root));
}
