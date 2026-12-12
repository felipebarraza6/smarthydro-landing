import type { CalloutKey, JourneyFrame, JourneyScene } from './JourneyScene';

type Mode = 'static' | '2d' | '3d';
type Point = { x: number; y: number } | null;
type Focus = { x: number; y: number; s: number };

const DAMPING = 4.2;
/** Tramos de espera al entrar y al salir: el primer y el último encuadre se sostienen un momento. */
const HOLD_IN = 0.03;
const HOLD_OUT = 0.08;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

function hasCapableWebGL2() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    let renderer = String(gl.getParameter(gl.RENDERER));
    // Chromium y Safari enmascaran RENDERER; Firefox ya entrega el real y desaconseja la extensión.
    if (/webkit webgl/i.test(renderer)) {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      if (info) renderer = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    }
    return !SOFTWARE_RENDERER.test(renderer);
  } catch {
    return false;
  }
}

function decideMode(): Mode {
  const params = new URLSearchParams(location.search);
  const forced = params.get('recorrido');
  if (forced === '3d' || forced === '2d' || forced === 'static') return forced;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'static';
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  const roomy = window.innerWidth >= 1024 && window.innerHeight >= 600;
  const strong = (navigator.hardwareConcurrency ?? 4) >= 4 && (nav.deviceMemory ?? 8) >= 4;
  if (roomy && strong && !nav.connection?.saveData && hasCapableWebGL2()) return '3d';
  return '2d';
}

export function initJourney(section: HTMLElement) {
  const mode = decideMode();
  section.dataset.mode = mode;
  if (mode === 'static') return;

  const track = section.querySelector<HTMLElement>('.journey__track')!;
  const visual = section.querySelector<HTMLElement>('.journey__visual')!;
  const veilTop = section.querySelector<HTMLElement>('.journey__veil--top')!;
  const veilBottom = section.querySelector<HTMLElement>('.journey__veil--bottom')!;
  const stages = [...section.querySelectorAll<HTMLElement>('.journey__stage')];
  const railButtons = [...section.querySelectorAll<HTMLButtonElement>('[data-go]')];
  const railFill = section.querySelector<HTMLElement>('.journey__rail-fill')!;
  const callouts = [...section.querySelectorAll<HTMLElement>('.callout')];
  const cutFrame = section.querySelector<HTMLElement>('.journey__cut-frame')!;
  const cutImage = section.querySelector<HTMLElement>('.journey__cut-media')!;
  const keysAt = stages.map((el) => Number(el.dataset.at));
  const focus: Focus[] = stages.map((el) => JSON.parse(el.dataset.focus!) as Focus);
  const cutAnchors = JSON.parse(section.dataset.anchors!) as Record<string, [number, number]>;
  const calloutKeys = [...new Set(callouts.map((c) => c.dataset.key as CalloutKey))];

  let trackTop = 0;
  let trackLen = 1;
  let viewH = window.innerHeight;
  let visualW = 1;
  let visualH = 1;
  let cutW = 1;
  let cutH = 1;
  let cutLeft = 0;
  let cutTop = 0;
  let railVertical = mode === '3d';

  const measure = () => {
    viewH = window.innerHeight;
    const r = track.getBoundingClientRect();
    trackTop = r.top + window.scrollY;
    trackLen = Math.max(1, track.offsetHeight - viewH);
    visualW = visual.clientWidth;
    visualH = visual.clientHeight;
    cutW = cutFrame.clientWidth;
    cutH = cutFrame.clientHeight;
    const vr = visual.getBoundingClientRect();
    const cr = cutFrame.getBoundingClientRect();
    cutLeft = cr.left - vr.left;
    cutTop = cr.top - vr.top;
    const line = railFill.parentElement!;
    railVertical = line.clientHeight > line.clientWidth;
  };

  const scrollProgress = () => clamp((window.scrollY - trackTop) / trackLen);
  const toCamera = (p: number) => clamp((p - HOLD_IN) / (1 - HOLD_IN - HOLD_OUT));

  const weight = (p: number, at: number) => 1 - smoothstep(0.05, 0.12, Math.abs(p - at));

  let activeIndex = -1;
  const updateUi = (p: number, points: JourneyFrame['points'] | null) => {
    let best = 0;
    let bestW = -1;
    stages.forEach((el, i) => {
      const w = weight(p, keysAt[i]!);
      if (w > bestW) {
        bestW = w;
        best = i;
      }
      const shift = clamp((keysAt[i]! - p) * 220, -28, 28);
      el.style.opacity = w.toFixed(3);
      el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
      el.style.visibility = w < 0.01 ? 'hidden' : 'visible';
    });
    if (best !== activeIndex) {
      activeIndex = best;
      railButtons.forEach((b, i) => (i === best ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    }
    railFill.style.transform = `scale${railVertical ? 'Y' : 'X'}(${p.toFixed(4)})`;

    let pointFor: (key: string) => Point;
    if (points) {
      pointFor = (key) => points[key as CalloutKey] ?? null;
    } else if (mode === '3d') {
      pointFor = () => null;
    } else {
      const f = cutTransform(p);
      cutImage.style.transform = `translate3d(${f.tx.toFixed(2)}px, ${f.ty.toFixed(2)}px, 0) scale(${f.s.toFixed(4)})`;
      pointFor = (key) => {
        const a = cutAnchors[key];
        if (!a) return null;
        return { x: cutLeft + f.tx + (a[0] / 100) * cutW * f.s, y: cutTop + f.ty + (a[1] / 100) * cutH * f.s };
      };
    }

    for (const el of callouts) {
      const i = Number(el.dataset.stage);
      const pt = pointFor(el.dataset.key!);
      const w = weight(p, keysAt[i]!);
      if (!pt || w < 0.01 || pt.x < 0 || pt.y < 0 || pt.x > visualW || pt.y > visualH) {
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
        continue;
      }
      el.style.visibility = 'visible';
      el.style.opacity = w.toFixed(3);
      el.classList.toggle('is-left', pt.x > (mode === '3d' ? visualW * 0.62 : cutLeft + cutW * 0.62));
      el.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0)`;
    }
  };

  /** Cámara 2D sobre el corte renderizado: escala y encuadre interpolados entre etapas. */
  const cutTransform = (p: number) => {
    const last = focus.length - 1;
    let i = 0;
    while (i < last - 1 && p > keysAt[i + 1]!) i++;
    const t = smootherstep(clamp((p - keysAt[i]!) / (keysAt[i + 1]! - keysAt[i]!)));
    const a = focus[i]!;
    const b = focus[i + 1]!;
    const s = a.s + (b.s - a.s) * t;
    const fx = a.x + (b.x - a.x) * t;
    const fy = a.y + (b.y - a.y) * t;
    const tx = clamp(cutW / 2 - (fx / 100) * cutW * s, cutW - cutW * s, 0);
    const ty = clamp(cutH / 2 - (fy / 100) * cutH * s, cutH - cutH * s, 0);
    return { s, tx, ty };
  };

  const updateVeils = () => {
    const top = track.getBoundingClientRect().top;
    veilTop.style.opacity = clamp(top / viewH).toFixed(3);
    veilBottom.style.opacity = smoothstep(1 - HOLD_OUT * 0.9, 1, scrollProgress()).toFixed(3);
  };

  /* —— Bucle de interfaz (2D, o 3D mientras se ve el póster) —— */
  let target = toCamera(scrollProgress());
  let shown = target;
  let raf = 0;
  let lastT = 0;
  let near = false;
  let live = false;
  let scene: JourneyScene | null = null;

  const uiTick = (now: number) => {
    const dt = Math.min(0.05, (now - (lastT || now)) / 1000);
    lastT = now;
    const k = 1 - Math.exp(-dt * DAMPING);
    shown = Math.abs(target - shown) < 1e-5 ? target : shown + (target - shown) * k;
    updateUi(shown, null);
    if (shown !== target && near && !live) raf = requestAnimationFrame(uiTick);
    else {
      raf = 0;
      lastT = 0;
    }
  };

  const kick = () => {
    if (!raf && near && !live) raf = requestAnimationFrame(uiTick);
  };

  const onScroll = () => {
    target = toCamera(scrollProgress());
    scene?.setProgress(target);
    updateVeils();
    kick();
  };

  const onResize = () => {
    measure();
    scene?.resize();
    onScroll();
    if (!live) updateUi(shown, null);
  };

  measure();
  updateVeils();
  updateUi(shown, null);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
  new ResizeObserver(() => onResize()).observe(document.body);

  new IntersectionObserver(
    ([entry]) => {
      near = entry!.isIntersecting;
      scene?.setActive(near && live && document.visibilityState === 'visible');
      if (near) kick();
    },
    { rootMargin: '10% 0px' },
  ).observe(track);

  document.addEventListener('visibilitychange', () => {
    scene?.setActive(near && live && document.visibilityState === 'visible');
  });

  const lenis = () => window.__lenis;
  railButtons.forEach((button, i) => {
    button.addEventListener('click', () => {
      const p = HOLD_IN + keysAt[i]! * (1 - HOLD_IN - HOLD_OUT);
      const y = trackTop + p * trackLen;
      const l = lenis();
      if (l) l.scrollTo(y, { duration: 1.6, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
      else window.scrollTo({ top: y, behavior: 'smooth' });
    });
  });

  if (mode !== '3d') return;

  /* —— 3D en vivo: carga diferida cuando el recorrido se acerca —— */
  const canvas = section.querySelector<HTMLCanvasElement>('.journey__canvas')!;
  const start = async () => {
    try {
      const { createJourneyScene } = await import('./JourneyScene');
      scene = await createJourneyScene({
        canvas,
        callouts: calloutKeys,
        onFrame: (frame) => {
          shown = frame.progress;
          updateUi(frame.progress, frame.points);
        },
        onFirstFrame: () => section.classList.add('is-live'),
        onLost: () => {
          live = false;
          section.classList.remove('is-live');
          kick();
        },
      });
      scene.setProgress(target);
      live = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      scene.setActive(near && document.visibilityState === 'visible');
      visual.addEventListener('pointermove', (e) => scene?.setPointer(e.clientX, e.clientY), { passive: true });
      visual.addEventListener('pointerleave', () => scene?.clearPointer());
    } catch (error) {
      console.warn('Recorrido 3D no disponible; se mantiene el póster.', error);
    }
  };

  const afterLoadIdle = () =>
    new Promise<void>((resolve) => {
      const idle = () =>
        'requestIdleCallback' in window ? requestIdleCallback(() => resolve(), { timeout: 2000 }) : setTimeout(resolve, 600);
      if (document.readyState === 'complete') idle();
      else addEventListener('load', idle, { once: true });
    });

  const loader = new IntersectionObserver(
    ([entry]) => {
      if (!entry!.isIntersecting) return;
      loader.disconnect();
      void afterLoadIdle().then(start);
    },
    { rootMargin: '150% 0px' },
  );
  loader.observe(section);
}
