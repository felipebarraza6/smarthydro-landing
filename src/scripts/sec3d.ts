import { loadSite, webglOK, onFirstInteraction } from '../three/load';

/** Sectores en 3D: islas por industria alrededor de Ikolu, enlazadas con la lista; sin WebGL queda el SVG. */
export function initSectors3D() {
  const root = document.querySelector<HTMLElement>('.sec-s');
  if (!root || !webglOK()) return;
  const fig = root.querySelector<HTMLElement>('.sec-s__map')!;
  const items = [...root.querySelectorAll<HTMLElement>('[data-sec-item]')];
  const ids = items.map((li) => li.dataset.secItem!);
  const names = items.map((li) => li.querySelector('strong')?.textContent?.split(' e ')[0] ?? '');
  const io = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    try {
      const host = document.createElement('div'); host.className = 'sec-s__3d'; fig.prepend(host);
      const m = await loadSite();
      const v = m.createViewer(host, { mode: 'sec', ids, names });
      const on = (id: string) => { items.forEach((li) => li.classList.toggle('is-on', li.dataset.secItem === id)); v.setHighlight(id ? [id] : []); };
      v.onHover(on); v.onPick(on);
      items.forEach((li) => { li.addEventListener('mouseenter', () => on(li.dataset.secItem!)); li.addEventListener('mouseleave', () => on('')); });
      await v.firstFrame();
      fig.classList.add('is-3d');
    } catch { /* se mantiene el SVG */ }
  }, { rootMargin: '500px 0px' });
  onFirstInteraction(() => io.observe(root));
}
