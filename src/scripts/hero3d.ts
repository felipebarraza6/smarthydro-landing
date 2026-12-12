import { loadSite, webglOK, onFirstInteraction } from '../three/load';
import type { Viewer } from '../three/site';

type Go = { k: 'rec'; i: number } | { k: 'eq'; tab: string } | { k: 'tx' };
const INFO: Record<string, { name: string; d: string; go: Go }> = {
  cabezal: { name: 'Cabezal', d: 'Placa y brida que sellan la captación; por el centro sale la columna.', go: { k: 'rec', i: 5 } },
  pozo: { name: 'Entubación y rejilla', d: 'Reviste la captación y deja entrar el agua del acuífero por la rejilla.', go: { k: 'rec', i: 0 } },
  bomba: { name: 'Bomba sumergible', d: 'Va al fondo, bajo el agua, e impulsa el flujo por la columna.', go: { k: 'rec', i: 2 } },
  columna: { name: 'Columna de impulsión', d: 'Tubería que sube el agua desde la bomba hasta el cabezal.', go: { k: 'rec', i: 4 } },
  nivel: { name: 'Sensor de nivel', d: 'Sonda que cuelga de su cable y mide la columna de agua sobre ella.', go: { k: 'rec', i: 3 } },
  caudalimetro: { name: 'Caudalímetro', d: 'Mide el caudal instantáneo y el volumen totalizado en la descarga.', go: { k: 'eq', tab: 'caudalimetro' } },
  logger: { name: 'Logger y panel solar', d: 'Registra caudal y nivel, los respalda y los transmite a Ikolu.', go: { k: 'eq', tab: 'logger' } },
  senal: { name: 'Ikolu y DGA', d: 'Ikolu valida y respalda los datos y los envía a la DGA.', go: { k: 'tx' } },
  estanque: { name: 'Estanque de acumulación', d: 'Recibe el agua que ya midió el caudalímetro.', go: { k: 'rec', i: 0 } },
  'capa-pasto': { name: 'Suelo superficial', d: 'Sostiene los equipos y el estanque en la superficie.', go: { k: 'rec', i: 0 } },
  'capa-suelo': { name: 'Suelo y subsuelo', d: 'Capas que atraviesa la captación hasta llegar al acuífero.', go: { k: 'rec', i: 1 } },
  'capa-arcilla': { name: 'Arcilla', d: 'Capa poco permeable sobre el acuífero.', go: { k: 'rec', i: 1 } },
  acuifero: { name: 'Acuífero', d: 'Grava y arena con agua: de ahí se extrae lo que se mide.', go: { k: 'rec', i: 1 } },
  'capa-roca': { name: 'Roca base', d: 'El fondo sobre el que se apoya el acuífero.', go: { k: 'rec', i: 1 } },
};
const HREF = (g: Go) => (g.k === 'rec' ? '#recorrido' : g.k === 'eq' ? '#equipos' : '#transmision');

/**
 * Hero en 3D real. Para no afectar el LCP, primero se pinta el SVG y three.js se carga
 * con la primera interacción. Un clic sobre el SVG antes de que cargue el 3D queda en cola y se aplica al terminar.
 * Cada componente se separa en su lugar; "Ver más" lleva a la sección correspondiente.
 */
export function initHero3D() {
  const root = document.querySelector<HTMLElement>('.hero');
  if (!root || !webglOK()) return;
  root.classList.add('h3d-on');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const host = root.querySelector<HTMLElement>('.hero__3d')!;
  const fig = root.querySelector<HTMLElement>('.hero__scene')!;
  const card = root.querySelector<HTMLElement>('.hero__card')!;
  const cName = card.querySelector<HTMLElement>('.hero__cname')!, cDesc = card.querySelector<HTMLElement>('.hero__cdesc')!;
  const more = card.querySelector<HTMLAnchorElement>('.hero__more')!, close = card.querySelector<HTMLButtonElement>('.hero__close')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-h3d="reset"]')!;
  let v: Viewer | null = null, current = '', pending = '', started = false;

  const scrollTo = (sel: string) => {
    const el = document.querySelector<HTMLElement>(sel); if (!el) return;
    const lenis = (window as unknown as { __lenis?: { scrollTo: (t: HTMLElement, o?: object) => void } }).__lenis;
    if (lenis) lenis.scrollTo(el, { duration: 1 }); else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };
  const select = (id: string) => {
    if (!v) { pending = id; void start(); return; }
    if (!id || id === current || !INFO[id]) { current = ''; v.isolate(''); card.hidden = true; fig.classList.remove('has-card'); return; }
    current = id; v.isolate(id);
    const i = INFO[id];
    cName.textContent = i.name; cDesc.textContent = i.d; more.href = HREF(i.go);
    card.hidden = false; fig.classList.add('has-card');
  };
  more.addEventListener('click', (e) => {
    e.preventDefault();
    const g = INFO[current]?.go; if (!g) return;
    select('');
    if (g.k === 'rec') window.dispatchEvent(new CustomEvent('journey:go', { detail: g.i }));
    else if (g.k === 'eq') { window.dispatchEvent(new CustomEvent('equip:open', { detail: g.tab })); scrollTo('#equipos'); }
    else scrollTo('#transmision');
  });
  close.addEventListener('click', () => select(''));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) select(''); });
  window.addEventListener('hero:select', (e) => select((e as CustomEvent<string>).detail));
  reset.addEventListener('click', () => { select(''); v?.reset(); });

  async function start() {
    if (started) return;
    started = true;
    try {
      const m = await loadSite();
      const viewer = m.createViewer(host, { mode: 'hero' });
      viewer.onPick((id) => select(id));
      await viewer.firstFrame();
      v = viewer;
      (host as HTMLElement & { __v?: Viewer }).__v = viewer;
      root!.classList.add('is-3d');
      if (pending) { const p = pending; pending = ''; select(p); }
    } catch {
      root!.classList.remove('h3d-on');
      const p = pending; pending = '';
      if (p === 'cabezal') window.dispatchEvent(new CustomEvent('journey:start'));
      else if (p) window.dispatchEvent(new CustomEvent('equip:open', { detail: p }));
    }
  }
  onFirstInteraction(() => { void start(); });
  // Escritorio: el 3D se precarga en reposo tras la carga, sin esperar interacción (en móvil sigue esperando el primer gesto).
  if (window.matchMedia('(min-width: 900px) and (pointer: fine)').matches) {
    const idle = () => { const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: object) => void }).requestIdleCallback; if (ric) ric(() => void start(), { timeout: 2500 }); else setTimeout(() => void start(), 1200); };
    if (document.readyState === 'complete') setTimeout(idle, 1200); else window.addEventListener('load', () => setTimeout(idle, 1200), { once: true });
  }
}
