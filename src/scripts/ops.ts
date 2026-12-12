export function initOps() {
  const root = document.querySelector<HTMLElement>('.ops');
  if (!root) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const playBtn = root.querySelector<HTMLButtonElement>('.ops__play')!;
  const live = root.querySelector<HTMLElement>('[data-ops-live]')!;
  const state = root.querySelector<HTMLElement>('.ops__state')!;
  const tstate = root.querySelector<HTMLElement>('.ops__tstate')!;
  const read = root.querySelector('.op-read');
  const labels = ['Incidencia detectada', 'Alerta enviada', 'Ticket en curso', 'Resuelto'];
  let step = 0, timer = 0, playing = !reduce, visible = false;
  const steps = () => root.querySelector<HTMLElement>('[data-steps]:not([hidden])')!;
  const render = () => {
    root.dataset.step = String(step);
    steps().querySelectorAll<HTMLButtonElement>('[data-step-btn]').forEach((b) => (Number(b.dataset.stepBtn) === step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    state.textContent = labels[step];
    tstate.textContent = step === 3 ? 'Cerrado' : 'Abierto';
    if (read) read.textContent = root.dataset.case === 'corte' && step < 3 ? '0,0 L/s' : '12,4 L/s';
    const b = steps().querySelector<HTMLElement>('[aria-current] strong');
    live.textContent = b ? 'Paso ' + (step + 1) + ': ' + b.textContent : '';
  };
  const schedule = () => {
    clearInterval(timer);
    if (playing && visible) timer = window.setInterval(() => { step = (step + 1) % 4; render(); }, 3200);
  };
  root.querySelectorAll<HTMLButtonElement>('[data-case-btn]').forEach((b) => b.addEventListener('click', () => {
    root.dataset.case = b.dataset.caseBtn!;
    root.querySelectorAll('[data-case-btn]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    root.querySelectorAll<HTMLElement>('[data-steps]').forEach((s) => (s.hidden = s.dataset.steps !== b.dataset.caseBtn));
    step = 0; render(); schedule();
  }));
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-step-btn]');
    if (!b) return;
    step = Number(b.dataset.stepBtn); playing = false; playBtn.setAttribute('aria-pressed', 'false'); playBtn.textContent = 'Reproducir'; render(); schedule();
  });
  playBtn.addEventListener('click', () => {
    playing = !playing; playBtn.setAttribute('aria-pressed', String(playing)); playBtn.textContent = playing ? 'Pausar' : 'Reproducir'; schedule();
  });
  if (!playing) { playBtn.setAttribute('aria-pressed', 'false'); playBtn.textContent = 'Reproducir'; }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; schedule(); }, { threshold: 0.3 }).observe(root);
  render();
}
