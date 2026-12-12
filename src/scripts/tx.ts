export function initTx() {
  const root = document.querySelector<HTMLElement>('.tx');
  if (!root) return;
  const svg = root.querySelector('svg') as SVGSVGElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.querySelectorAll<HTMLInputElement>('input[name="tx-mode"]').forEach((input) =>
    input.addEventListener('change', () => {
      root.dataset.mode = input.value;
      root.querySelectorAll<HTMLElement>('[data-card]').forEach((c) => (c.hidden = c.dataset.card !== input.value));
    }),
  );
  if (reduce) { svg.pauseAnimations(); return; }
  new IntersectionObserver(([e]) => (e.isIntersecting ? svg.unpauseAnimations() : svg.pauseAnimations())).observe(root);
}
