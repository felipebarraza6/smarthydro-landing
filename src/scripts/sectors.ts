export function init() {

  const root = document.querySelector<HTMLElement>('.sec-s');
  root?.querySelectorAll<SVGGElement>('.sec').forEach((g) => {
    const on = (v: boolean) => root.querySelector('[data-sec-item="' + g.dataset.sec + '"]')?.classList.toggle('is-on', v);
    g.addEventListener('mouseenter', () => on(true)); g.addEventListener('mouseleave', () => on(false));
    g.addEventListener('focus', () => on(true)); g.addEventListener('blur', () => on(false));
  });

}
