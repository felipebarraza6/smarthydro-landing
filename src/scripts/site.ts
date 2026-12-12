import type Lenis from 'lenis';

declare global {
  interface Window {
    __lenis?: Lenis;
  }
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function initReveal() {
  const items = document.querySelectorAll<HTMLElement>('[data-reveal]');
  if (!items.length) return;
  if (reducedMotion() || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
  );
  items.forEach((el) => io.observe(el));
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const headerOffset = () => document.querySelector<HTMLElement>('.site-header')?.offsetHeight ?? 72;

function focusTarget(target: HTMLElement) {
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}

function initAnchors() {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href*="#"]');
    if (!link || link.origin !== location.origin || link.pathname !== location.pathname || !link.hash) return;
    const id = decodeURIComponent(link.hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    event.preventDefault();
    const lenis = window.__lenis;
    if (lenis) {
      lenis.scrollTo(target, {
        offset: id === 'contenido' ? 0 : -headerOffset(),
        duration: 1.4,
        easing: easeInOutCubic,
        onComplete: () => focusTarget(target),
      });
    } else {
      target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      focusTarget(target);
    }
    history.pushState(null, '', `#${id}`);
  });
}

/** Desplazamiento con amortiguación solo con puntero fino (rueda o trackpad); el táctil queda nativo. */
async function initSmoothScroll() {
  const fine = window.matchMedia('(pointer: fine)').matches;
  if (!fine || reducedMotion()) return;
  const { default: LenisCtor } = await import('lenis');
  window.__lenis = new LenisCtor({
    autoRaf: true,
    lerp: 0.1,
    smoothWheel: true,
    wheelMultiplier: 0.9,
    stopInertiaOnNavigate: true,
    prevent: (node) => node.closest('dialog, [data-lenis-prevent]') !== null,
  });
  window.dispatchEvent(new CustomEvent('lenis:ready'));
}

export function initSite() {
  initReveal();
  initAnchors();
  void initSmoothScroll();
}
