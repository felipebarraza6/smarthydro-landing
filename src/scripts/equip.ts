export function initEquip() {
  const root = document.querySelector<HTMLElement>('.equip');
  if (!root) return;
  const toggle = root.querySelector<HTMLButtonElement>('.equip__toggle')!;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const setExploded = (on: boolean) => {
    root.classList.toggle('is-exploded', on);
    toggle.setAttribute('aria-pressed', String(on));
    toggle.textContent = on ? 'Armar' : 'Desarmar';
  };
  const pick = (panel: HTMLElement, id: string) => {
    panel.querySelectorAll<HTMLElement>('[data-info]').forEach((el) => (el.hidden = el.dataset.info !== id));
    panel.querySelectorAll('.part').forEach((el) => el.classList.toggle('is-active', (el as HTMLElement).dataset.part === id));
    panel.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.pick === id)));
  };
  const select = (id: string, focus = false) => {
    tabs.forEach((t) => {
      const on = t.dataset.tab === id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    root.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== id));
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t.dataset.tab!));
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      select(n.dataset.tab!, true);
    });
  });
  toggle.addEventListener('click', () => setExploded(!root.classList.contains('is-exploded')));
  // Girar vista: media vuelta animada y cambio al lado opuesto del equipo.
  const turn = root.querySelector<HTMLButtonElement>('.equip__turn');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  turn?.addEventListener('click', () => {
    const flip = () => { const on = root.classList.toggle('is-flipped'); turn.setAttribute('aria-pressed', String(on)); };
    if (reduce) { flip(); return; }
    root.classList.remove('is-turning'); void root.offsetWidth; root.classList.add('is-turning');
    window.setTimeout(flip, 350);
    window.setTimeout(() => root.classList.remove('is-turning'), 750);
  });
  root.querySelectorAll<HTMLElement>('[data-panel]').forEach((panel) => {
    const first = panel.querySelector<HTMLElement>('[data-info]')?.dataset.info;
    if (first) pick(panel, first);
    panel.addEventListener('click', (e) => {
      const el = (e.target as Element).closest<HTMLElement>('[data-part], [data-pick]');
      if (!el) return;
      const id = el.dataset.part ?? el.dataset.pick!;
      pick(panel, id);
      if (!root.classList.contains('is-exploded')) setExploded(true);
    });
    panel.addEventListener('keydown', (e) => {
      const el = (e.target as Element).closest<HTMLElement>('[data-part]');
      if (!el || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      pick(panel, el.dataset.part!);
      if (!root.classList.contains('is-exploded')) setExploded(true);
    });
  });
  window.addEventListener('equip:open', (e) => {
    const id = (e as CustomEvent<string>).detail;
    select(tabs.some((t) => t.dataset.tab === id) ? id : 'logger');
    setExploded(true);
  });
  const io = new IntersectionObserver(([en]) => {
    if (!en.isIntersecting) return;
    io.disconnect();
    window.setTimeout(() => setExploded(true), 700);
  }, { threshold: 0.45 });
  io.observe(root.querySelector('.equip__stage')!);
}
