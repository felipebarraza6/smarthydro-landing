export function initCmp() {
  const root = document.querySelector<HTMLElement>('.cmp');
  if (!root) return;
  const stage = root.querySelector<HTMLElement>('.cmp__stage')!;
  const plane = root.querySelector<HTMLElement>('.cmp__plane')!;
  let rz = -45;
  const apply = () => {
    plane.style.setProperty('--rz', rz + 'deg');
    plane.querySelectorAll<HTMLElement>('.blk').forEach((b) => b.style.setProperty('--rz', rz + 'deg'));
  };
  apply();
  root.querySelectorAll<HTMLButtonElement>('[data-rot]').forEach((b) => b.addEventListener('click', () => { rz += Number(b.dataset.rot); apply(); }));
  root.querySelectorAll<HTMLButtonElement>('[data-spot]').forEach((b) => b.addEventListener('click', () => {
    root.querySelectorAll('[data-spot]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    root.querySelectorAll<HTMLElement>('[data-card]').forEach((c) => (c.hidden = c.dataset.card !== b.dataset.spot));
  }));
  root.querySelector('[data-spot]')?.setAttribute('aria-pressed', 'true');
  let startX = 0, startRz = 0, dragging = false, moved = false;
  stage.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('button')) return;
    dragging = true; moved = false; startX = e.clientX; startRz = rz; stage.setPointerCapture(e.pointerId); stage.classList.add('is-drag');
  });
  stage.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 3) moved = true;
    rz = startRz + dx * 0.4; apply();
  });
  const end = () => { dragging = false; stage.classList.remove('is-drag'); };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  void moved;
}
