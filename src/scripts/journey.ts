type Stop = { c: [number, number]; w: number; k: { x: number; y: number; t: string; side: number }[] };

export function initJourney() {
  const root = document.querySelector<HTMLElement>('.jr');
  if (!root) return;
  const svg = root.querySelector<SVGSVGElement>('.jr__svg')!;
  const stops: Stop[] = JSON.parse(svg.dataset.stops!);
  const cards = [...root.querySelectorAll<HTMLElement>('[data-card]')];
  const rail = [...root.querySelectorAll<HTMLButtonElement>('[data-go]')];
  const prev = root.querySelector<HTMLButtonElement>('[data-dir="-1"]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-dir="1"]')!;
  const bar = root.querySelector<HTMLElement>('.jr__bar')!;
  const layer = root.querySelector<HTMLElement>('.jr__labels')!;
  const labels: { el: HTMLElement; x: number; y: number; side: number; stop: number }[] = [];
  stops.forEach((s, i) => s.k.forEach((c) => {
    const el = document.createElement('div');
    el.className = 'jl' + (c.side < 0 ? ' jl--l' : '');
    el.innerHTML = '<span class="jl__dot"></span><span class="jl__line"></span><span class="jl__txt"></span>';
    el.querySelector('.jl__txt')!.textContent = c.t;
    layer.appendChild(el);
    labels.push({ el, x: c.x, y: c.y, side: c.side, stop: i });
  }));
  const place = () => {
    const r = svg.getBoundingClientRect();
    const sc = Math.max(r.width / cur[2], r.height / cur[3]);
    const ox = (r.width - cur[2] * sc) / 2, oy = (r.height - cur[3] * sc) / 2;
    for (const l of labels) {
      const x = ox + (l.x - cur[0]) * sc, y = oy + (l.y - cur[1]) * sc;
      const w = l.side < 0 ? l.el.offsetWidth : 0;
      l.el.style.transform = 'translate(' + (x - w).toFixed(1) + 'px,' + (y - l.el.offsetHeight / 2).toFixed(1) + 'px)';
    }
  };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const n = stops.length;
  let active = -1;
  let cur = [0, 0, 0, 0];
  let anim = 0;

  const target = (i: number) => {
    const s = stops[i];
    const r = svg.getBoundingClientRect();
    const aspect = r.height / Math.max(1, r.width);
    const mobile = r.width < 900;
    let w = s.w * (mobile ? 1.05 : 1);
    if (mobile) w = Math.max(w, s.w);
    const h = w * aspect;
    // En escritorio el texto ocupa la izquierda: corremos el encuadre para que el objeto quede a la derecha del centro.
    const shiftX = mobile ? 0 : w * 0.14;
    const shiftY = mobile ? h * 0.12 : 0;
    return [s.c[0] - w / 2 - shiftX, s.c[1] - h / 2 + shiftY, w, h];
  };
  const apply = (v: number[]) => { svg.setAttribute('viewBox', v.map((x) => x.toFixed(1)).join(' ')); place(); };
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const fly = (to: number[]) => {
    cancelAnimationFrame(anim);
    if (reduce || cur[2] === 0) { cur = to; apply(cur); return; }
    const from = cur.slice();
    const t0 = performance.now();
    const dur = 1100;
    const step = (t: number) => {
      const k = ease(Math.min(1, (t - t0) / dur));
      // Arco de cámara: se aleja un poco a mitad de camino para dar sensación de vuelo.
      const zoomOut = Math.sin(k * Math.PI) * 0.12;
      const v = from.map((a, j) => a + (to[j] - a) * k);
      const cx = v[0] + v[2] / 2, cy = v[1] + v[3] / 2;
      v[2] *= 1 + zoomOut; v[3] *= 1 + zoomOut; v[0] = cx - v[2] / 2; v[1] = cy - v[3] / 2;
      cur = v; apply(v);
      if (k < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  };
  const setActive = (i: number) => {
    if (i === active) return;
    active = i;
    cards.forEach((c, j) => c.setAttribute('aria-hidden', String(j !== i)));
    rail.forEach((b, j) => (j === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    labels.forEach((l) => l.el.classList.toggle('is-on', l.stop === i));
    prev.disabled = i === 0;
    next.disabled = i === n - 1;
    bar.style.setProperty('--p', String((i + 1) / n));
    fly(target(i));
    window.dispatchEvent(new CustomEvent('journey:step', { detail: i }));
  };
  const range = () => {
    const top = root.getBoundingClientRect().top + window.scrollY;
    return { top, len: root.offsetHeight - window.innerHeight };
  };
  const onScroll = () => {
    const { top, len } = range();
    const p = Math.min(0.9999, Math.max(0, (window.scrollY - top) / Math.max(1, len)));
    setActive(Math.floor(p * n));
  };
  const goTo = (i: number) => {
    const { top, len } = range();
    const y = top + ((i + 0.5) / n) * len;
    const lenis = (window as unknown as { __lenis?: { scrollTo: (y: number, o?: object) => void } }).__lenis;
    if (lenis) lenis.scrollTo(y, { duration: 1 });
    else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  };
  rail.forEach((b) => b.addEventListener('click', () => goTo(Number(b.dataset.go))));
  prev.addEventListener('click', () => goTo(Math.max(0, active - 1)));
  next.addEventListener('click', () => goTo(Math.min(n - 1, active + 1)));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && (e.target as Element).closest('.jr__nav, .jr__rail')) { e.preventDefault(); goTo(Math.min(n - 1, active + 1)); }
    if (e.key === 'ArrowUp' && (e.target as Element).closest('.jr__nav, .jr__rail')) { e.preventDefault(); goTo(Math.max(0, active - 1)); }
  });
  window.addEventListener('journey:start', () => goTo(1));
  window.addEventListener('journey:go', (e) => goTo((e as CustomEvent<number>).detail));
  let ticking = false;
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; onScroll(); }); } }, { passive: true });
  window.addEventListener('resize', () => { if (active >= 0) { cur = target(active); apply(cur); } });
  new IntersectionObserver(([e]) => {
    root.classList.toggle('is-paused', !e.isIntersecting);
    if (reduce) return;
    if (e.isIntersecting) svg.unpauseAnimations(); else svg.pauseAnimations();
  }).observe(root);
  if (reduce) svg.pauseAnimations();
  onScroll();
}
