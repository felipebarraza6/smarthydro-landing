export function initHero() {

  const root = document.querySelector<HTMLElement>('.hero');
  if (!root) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const svg = root.querySelector('svg') as SVGSVGElement;
  const q = root.querySelector('[data-live="q"]')!, v = root.querySelector('[data-live="v"]')!, n = root.querySelector('[data-live="n"]')!;
  const read = root.querySelector('.meter-read');
  const nf1 = new Intl.NumberFormat('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nf0 = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
  let vol = 48213, t = 0, timer = 0;
  const tick = () => {
    t += 1;
    const flow = 12.4 + Math.sin(t / 3) * 0.6 + (Math.random() - 0.5) * 0.2;
    vol += flow * 0.06;
    q.textContent = nf1.format(flow);
    v.textContent = nf0.format(vol);
    n.textContent = nf1.format(38.6 + Math.sin(t / 9) * 0.3);
    if (read) read.textContent = nf1.format(flow) + ' L/s';
  };
  const io = new IntersectionObserver(([e]) => {
    root.classList.toggle('is-paused', !e.isIntersecting);
    if (reduce) return;
    if (e.isIntersecting) { if (!timer) timer = window.setInterval(tick, 1000); svg.unpauseAnimations(); }
    else { clearInterval(timer); timer = 0; svg.pauseAnimations(); }
  });
  io.observe(root);
  if (reduce) svg.pauseAnimations();
  // Paralaje sutil con el puntero: capa lejana y escena se mueven en sentidos opuestos.
  if (!reduce && window.matchMedia('(pointer: fine)').matches) {
    let raf = 0;
    root.addEventListener('pointermove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = root.getBoundingClientRect();
        root.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        root.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      });
    });
  }
  // Con 3D disponible, el clic sobre el SVG queda en cola y separa el componente cuando el 3D carga.
  const h3d = () => root.classList.contains('h3d-on');
  root.querySelectorAll<SVGAElement>('a[data-journey]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    window.dispatchEvent(h3d() ? new CustomEvent('hero:select', { detail: 'cabezal' }) : new CustomEvent('journey:start'));
  }));
  root.querySelectorAll<SVGAElement>('a[data-equip]').forEach((a) => a.addEventListener('click', (e) => {
    if (h3d()) { e.preventDefault(); window.dispatchEvent(new CustomEvent('hero:select', { detail: a.dataset.equip })); }
    else window.dispatchEvent(new CustomEvent('equip:open', { detail: a.dataset.equip }));
  }));

}
