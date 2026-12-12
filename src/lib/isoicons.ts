import { Iso, pts } from './iso';

/** Set propio de íconos isométricos: trazo navy + cara superior en acento. 32×32. */
const I = new Iso(6.6, 16, 7, false);
I.plain = true;
I.grain = false;
const st = 'stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"';
const T = 'var(--icon-top, #cccf07)';
const S1 = 'var(--icon-side, #e8edf6)';
const S2 = 'var(--icon-side2, #b3c0d6)';
const box = (x: number, y: number, z: number, w: number, d: number, h: number) =>
  '<g ' + st + '>' + I.box(x, y, z, w, d, h, { top: T, left: S1, right: S2 }) + '</g>';
const cyl = (x: number, y: number, z: number, r: number, h: number) => '<g ' + st + '>' + I.cyl(x, y, z, r, h, S1, T) + '</g>';
const line = (a: [number, number, number][]) => '<path d="' + I.path(a) + '" fill="none" ' + st + '/>';

const ICONS = {
  logger: box(0.4, 0.4, 0, 1.6, 1, 2.6) + line([[1.2, 1.4, 1.2], [1.9, 1.4, 1.2]]) + line([[1.6, 0.6, 2.6], [1.6, 0.6, 3.6]]),
  meter: cyl(1.2, 1.2, 1.2, 0.9, 0.5) + line([[-0.6, 1.2, 0.6], [3, 1.2, 0.6]]) + box(0.8, 0.8, 1.7, 0.8, 0.8, 0.6),
  well: cyl(1.2, 1.2, 0, 1.2, 1.2) + '<g ' + st + '>' + I.ellipse(1.2, 1.2, 1.2, 0.7, '#3fa7d6') + '</g>',
  tower: '<g fill="none" ' + st + '><path d="M10 9a7 7 0 0 1 0 8M22 9a7 7 0 0 0 0 8"/></g>' + line([[0.9, 0.9, 0], [1.5, 1.5, 4], [2.1, 2.1, 0]]) + line([[1.2, 1.2, 1.3], [1.8, 1.8, 1.3]]) + '<g ' + st + '>' + I.ellipse(1.5, 1.5, 4.1, 0.25, T) + '</g>',
  satellite: box(1, 1, 2, 0.9, 0.9, 0.9) + '<g ' + st + '>' + I.poly([[-0.8, 1.2, 2.6], [0.9, 1.2, 2.6], [0.9, 1.6, 2.2], [-0.8, 1.6, 2.2]], T) + I.poly([[2, 1.2, 2.6], [3.7, 1.2, 2.6], [3.7, 1.6, 2.2], [2, 1.6, 2.2]], T) + '</g>',
  network: box(0.2, 0.2, 0, 1, 1, 0.8) + box(2, 2, 0, 1, 1, 0.8) + box(2, 0.2, 0, 1, 1, 0.8) + line([[1.2, 0.7, 0.4], [2, 0.7, 0.4]]) + line([[2.5, 1.2, 0.4], [2.5, 2, 0.4]]),
  cloud: box(0.3, 0.3, 0, 2.4, 2.4, 0.7) + box(0.3, 0.3, 0.9, 2.4, 2.4, 0.7) + box(0.3, 0.3, 1.8, 2.4, 2.4, 0.7),
  report: '<g ' + st + '>' + I.poly([[0.3, 0.3, 0], [2.7, 0.3, 0], [2.7, 3, 0], [0.3, 3, 0]], S1) + '</g>' + box(0.3, 0.3, 0.05, 2.4, 2.7, 0.15) + line([[0.8, 1, 0.2], [2.2, 1, 0.2]]) + line([[0.8, 1.7, 0.2], [2.2, 1.7, 0.2]]) + line([[0.8, 2.4, 0.2], [1.7, 2.4, 0.2]]),
  ticket: box(0.2, 0.6, 0, 2.6, 1.8, 0.5) + line([[1.4, 0.6, 0.5], [1.4, 2.4, 0.5]]),
  alert: cyl(1.4, 1.4, 0, 1, 0.5) + box(1.1, 1.1, 0.5, 0.6, 0.6, 2.2),
  shield: '<g ' + st + '>' + I.poly([[0.4, 1.4, 3], [2.4, 1.4, 3], [2.4, 1.4, 1.2], [1.4, 1.4, 0], [0.4, 1.4, 1.2]], T) + '</g>' + line([[0.9, 1.4, 1.6], [1.3, 1.4, 1.1], [2, 1.4, 2.2]]),
  layers: box(0.3, 0.3, 0, 2.4, 2.4, 0.4) + box(0.3, 0.3, 1, 2.4, 2.4, 0.4) + box(0.3, 0.3, 2, 2.4, 2.4, 0.4),
  sanitaria: cyl(1.4, 1.4, 1.6, 1.1, 1.2) + line([[1, 1, 0], [1, 1, 1.6]]) + line([[1.8, 1.8, 0], [1.8, 1.8, 1.6]]),
  industrial: box(0.2, 0.6, 0, 2.4, 1.8, 1.4) + cyl(2.2, 0.9, 1.4, 0.3, 1.6),
  agricola: '<g ' + st + '>' + I.poly([[0, 0, 0], [3, 0, 0], [3, 3, 0], [0, 3, 0]], S1) + '</g>' + line([[0.5, 0.4, 0], [0.5, 2.6, 0]]) + line([[1.5, 0.4, 0], [1.5, 2.6, 0]]) + line([[2.5, 0.4, 0], [2.5, 2.6, 0]]) + cyl(1.5, 1.5, 0, 0.3, 1.6),
  energia: line([[1.5, 1.5, 0], [1.5, 1.5, 3]]) + line([[1.5, 1.5, 3], [0.3, 1.5, 3.8]]) + line([[1.5, 1.5, 3], [2.6, 1.5, 3.9]]) + line([[1.5, 1.5, 3], [1.5, 1.5, 1.7]]),
  pesquera: '<g ' + st + '>' + I.ellipse(1.5, 1.5, 0, 1.4, S1) + I.ellipse(1.5, 1.5, 0, 0.7, T) + '</g>' + line([[1.5, 1.5, 0], [1.5, 1.5, 1.4]]),
  construccion: box(0.3, 0.8, 0, 1.4, 1.4, 2.6) + line([[2.4, 0.4, 0], [2.4, 0.4, 3.6], [0, 0.4, 3.6]]),
  check: box(0.4, 0.4, 0, 2.2, 2.2, 0.5) + line([[0.9, 1.6, 0.5], [1.4, 2.1, 0.5], [2.3, 0.9, 0.5]]),
} as const;

export type IsoIconName = keyof typeof ICONS;

/** Caja contenedora real del dibujo, para que ningún ícono quede recortado. */
function viewBox(svg: string) {
  const xs: number[] = [], ys: number[] = [];
  const add = (x: number, y: number) => { if (Number.isFinite(x) && Number.isFinite(y)) { xs.push(x); ys.push(y); } };
  for (const m of svg.matchAll(/points="([^"]+)"/g)) for (const pr of m[1].trim().split(/\s+/)) { const [x, y] = pr.split(',').map(Number); add(x, y); }
  for (const m of svg.matchAll(/<ellipse[^>]*cx="([-\d.]+)" cy="([-\d.]+)" rx="([-\d.]+)" ry="([-\d.]+)"/g)) { const [cx, cy, rx, ry] = m.slice(1).map(Number); add(cx - rx, cy - ry); add(cx + rx, cy + ry); }
  for (const m of svg.matchAll(/ d="([^"]+)"/g)) {
    for (const c of m[1].matchAll(/([MLA])([^MLAZmlaqtz]+)/g)) {
      const n = c[2].trim().split(/[\s,]+/).map(Number);
      if (c[1] === 'A') add(n[5], n[6]); else for (let i = 0; i + 1 < n.length; i += 2) add(n[i], n[i + 1]);
    }
  }
  const pad = 1.6;
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
  const side = Math.max(x1 - x0, y1 - y0, 32);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return [cx - side / 2, cy - side / 2, side, side].map((v) => Math.round(v * 10) / 10).join(' ');
}
const BOXES = Object.fromEntries(Object.entries(ICONS).map(([k, v]) => [k, viewBox(v)])) as Record<IsoIconName, string>;

export function isoIcon(name: IsoIconName, cls = '') {
  return '<svg class="iso-icon ' + cls + '" viewBox="' + BOXES[name] + '" aria-hidden="true" focusable="false">' + ICONS[name] + '</svg>';
}
export { pts };
