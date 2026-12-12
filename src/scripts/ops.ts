/** Centro de control: avanza paso a paso un caso real (sin señal o corte de agua). */
export function initOps() {
  const root = document.querySelector<HTMLElement>('.ops');
  if (!root) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const playBtn = root.querySelector<HTMLButtonElement>('.ops__play')!;
  const live = root.querySelector<HTMLElement>('[data-ops-live]')!;
  const state = root.querySelector<HTMLElement>('.ops__state')!;
  const tstate = root.querySelector<HTMLElement>('.ops__tstate')!;
  const cat = root.querySelector<HTMLElement>('.ops__cat')!;
  const bar = root.querySelector<HTMLElement>('.ops__progress')!;
  const read = root.querySelector('.op-read');
  const phases = (root.dataset.phases || '').split(',');
  const labels = (root.dataset.status || '').split('|');
  const tickets = (root.dataset.ticket || '').split('|');
  const N = phases.length;
  let step = 0, timer = 0, playing = !reduce, visible = false;
  const steps = () => root.querySelector<HTMLElement>('[data-steps]:not([hidden])')!;
  const render = () => {
    root.dataset.step = String(step);
    root.dataset.phase = phases[step];
    if (tickets[step]) root.setAttribute('data-ticket-on', ''); else root.removeAttribute('data-ticket-on');
    steps().querySelectorAll<HTMLButtonElement>('[data-step-btn]').forEach((b) => (Number(b.dataset.stepBtn) === step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    state.textContent = labels[step];
    tstate.textContent = tickets[step] || '';
    bar.style.setProperty('--p', ((step + 1) / N) * 100 + '%');
    if (read) read.textContent = root.dataset.case === 'corte' && phases[step] !== 'ok' && phases[step] !== 'done' ? '0,0 L/s' : '12,4 L/s';
    const b = steps().querySelector<HTMLElement>('[aria-current] strong');
    live.textContent = b ? 'Paso ' + (step + 1) + ' de ' + N + ': ' + b.textContent : '';
  };
  const schedule = () => {
    clearInterval(timer);
    if (playing && visible) timer = window.setInterval(() => { step = (step + 1) % N; render(); }, 3400);
  };
  const stop = () => { playing = false; playBtn.setAttribute('aria-pressed', 'false'); playBtn.textContent = 'Reproducir'; };
  root.querySelectorAll<HTMLButtonElement>('[data-case-btn]').forEach((b) => b.addEventListener('click', () => {
    root.dataset.case = b.dataset.caseBtn!;
    cat.textContent = b.dataset.cat || '';
    root.querySelectorAll('[data-case-btn]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    root.querySelectorAll<HTMLElement>('[data-steps]').forEach((s) => (s.hidden = s.dataset.steps !== b.dataset.caseBtn));
    step = 0; render(); schedule();
  }));
  root.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((b) => b.addEventListener('click', () => {
    step = (step + Number(b.dataset.nav) + N) % N; stop(); render(); schedule();
  }));
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-step-btn]');
    if (!b) return;
    step = Number(b.dataset.stepBtn); stop(); render(); schedule();
  });
  playBtn.addEventListener('click', () => {
    playing = !playing; playBtn.setAttribute('aria-pressed', String(playing)); playBtn.textContent = playing ? 'Pausar' : 'Reproducir'; schedule();
  });
  if (!playing) stop();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; schedule(); }, { threshold: 0.3 }).observe(root);
  render();
}
