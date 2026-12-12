export function init() {

  const el = document.querySelector<HTMLElement>('.infra');
  if (el) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { el.classList.add('is-open'); o.disconnect(); } }, { threshold: 0.35 }).observe(el);

}
