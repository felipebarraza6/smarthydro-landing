import { loadSite, webglOK } from '../three/load';

/**
 * Hero en 3D real. Para no afectar el LCP, primero se pinta el SVG y three.js se carga
 * con la primera interacción (puntero, toque, teclado o scroll) o cuando el navegador queda libre.
 */
export function initHero3D() {
  const root = document.querySelector<HTMLElement>('.hero');
  if (!root || !webglOK()) return;
  const host = root.querySelector<HTMLElement>('.hero__3d')!;
  const tools = root.querySelector<HTMLElement>('.hero__tools')!;
  const btnEx = tools.querySelector<HTMLButtonElement>('[data-h3d="explode"]')!;
  const btnSee = tools.querySelector<HTMLButtonElement>('[data-h3d="see"]')!;
  let picked = 'caudalimetro';
  let started = false;
  const start = async () => {
    if (started) return;
    started = true;
    evs.forEach((ev) => window.removeEventListener(ev, start));
    try {
      const m = await loadSite();
      const v = m.createViewer(host, { mode: 'hero' });
      v.onPick((id) => {
        if (id === 'caudalimetro' || id === 'logger') {
          picked = id;
          v.focus(id); v.setHighlight([id]); v.setExploded(true);
          btnEx.textContent = 'Armar'; btnEx.setAttribute('aria-pressed', 'true');
          btnSee.hidden = false;
        } else if (['pozo', 'acuifero', 'columna', 'bomba', 'nivel', 'cabezal'].includes(id)) {
          window.dispatchEvent(new CustomEvent('journey:start'));
        }
      });
      btnEx.addEventListener('click', () => {
        const on = !v.isExploded();
        v.setExploded(on); v.setHighlight([]);
        if (!on) { v.focus('hero'); btnSee.hidden = true; }
        btnEx.textContent = on ? 'Armar' : 'Desarmar'; btnEx.setAttribute('aria-pressed', String(on));
      });
      tools.querySelector('[data-h3d="reset"]')!.addEventListener('click', () => { v.setHighlight([]); v.focus('hero'); v.reset(); });
      btnSee.addEventListener('click', () => window.dispatchEvent(new CustomEvent('equip:open', { detail: picked })));
      await v.firstFrame();
      root.classList.add('is-3d');
    } catch { /* se mantiene el SVG */ }
  };
  const evs = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart'];
  evs.forEach((ev) => window.addEventListener(ev, start, { once: true, passive: true }));
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  window.addEventListener('load', () => window.setTimeout(() => (idle ? idle(start, { timeout: 2000 }) : start()), 6000), { once: true });
}
