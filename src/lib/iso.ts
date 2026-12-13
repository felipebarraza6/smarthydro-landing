/**
 * Motor isométrico mínimo (SVG en build): proyección 30°, cajas, cilindros y planos.
 * Todo se genera como texto SVG en el frontmatter de Astro; el navegador no ejecuta nada de esto.
 */
export const COS = Math.cos(Math.PI / 6);
export const SIN = 0.5;
export type P = [number, number];
export type Faces = { top?: string; left?: string; right?: string; stroke?: string; cls?: string; sw?: number; flat?: boolean; shadow?: boolean };

const f = (n: number) => Math.round(n * 10) / 10;
export const pts = (ps: P[]) => ps.map((p) => f(p[0]) + ',' + f(p[1])).join(' ');

export class Iso {
  constructor(
    public s = 20,
    public ox = 0,
    public oy = 0,
    /** Sombras de contacto automáticas bajo objetos apoyados en z = 0. */
    public ground = true,
  ) {}

  /** Grano en caras grandes (suelos, hormigón). Desactivar para plástico o metal pulido. */
  grain = true;

  /** Espejo horizontal de la vista (1 normal, -1 vista desde el otro lado). */
  fx = 1;

  /** Sin volumen ni sombras (íconos de trazo). */
  plain = false;

  /** Sombra de contacto difusa, desplazada hacia abajo a la derecha (luz arriba a la izquierda). */
  shadow(x: number, y: number, z: number, w: number, d: number, o = 0.32) {
    const e = 0.12;
    return '<polygon points="' + pts([this.p(x + 0.1, y + 0.05, z), this.p(x + w + e + 0.35, y, z), this.p(x + w + e + 0.35, y + d + e + 0.3, z), this.p(x + 0.1, y + d + e + 0.3, z)]) + '" fill="#0b1426" opacity="' + o + '" filter="url(#m-soft)"/>';
  }

  /** Volumen de 3 tonos para una caja ya dibujada: degradados, grano y luz de borde. */
  private shade(T: P[], L: P[], R: P[], big: boolean) {
    const none = ' stroke="none"';
    let o = '<polygon points="' + pts(L) + '" fill="url(#m-l)"' + none + '/>' +
      '<polygon points="' + pts(R) + '" fill="url(#m-r)"' + none + '/>' +
      '<polygon points="' + pts(T) + '" fill="url(#m-t)"' + none + '/>';
    if (big && this.grain) o += '<path d="M' + pts(L) + 'ZM' + pts(R) + 'ZM' + pts(T) + 'Z" fill="url(#m-grain)" opacity=".5"' + none + '/>';
    o += '<polyline points="' + pts([T[3], T[2], T[1]]) + '" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".9" stroke-linejoin="round"/>' +
      '<polyline points="' + pts([T[2], L[1]]) + '" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width=".8"/>';
    return o;
  }

  p(x: number, y: number, z = 0): P {
    return [this.ox + this.fx * (x - y) * COS * this.s, this.oy + (x + y) * SIN * this.s - z * this.s];
  }

  /** Desplazamiento en pantalla de un vector 3D (para vistas explotadas). */
  v(x: number, y: number, z = 0): P {
    return [this.fx * (x - y) * COS * this.s, (x + y) * SIN * this.s - z * this.s];
  }

  poly(ps: [number, number, number][], fill: string, extra = '') {
    return '<polygon points="' + pts(ps.map(([x, y, z]) => this.p(x, y, z))) + '" fill="' + fill + '" ' + extra + '/>';
  }

  /** Caja con las tres caras visibles: superior, izquierda (y+d) y derecha (x+w). */
  box(x: number, y: number, z: number, w: number, d: number, h: number, c: Faces = {}) {
    const { top = '#d5deee', left = '#9fb0cf', right = '#7c8fb3', stroke = 'none', cls = '', sw = 1, flat = false } = c;
    const st = stroke === 'none' ? '' : ' stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linejoin="round"';
    const T = [this.p(x, y, z + h), this.p(x + w, y, z + h), this.p(x + w, y + d, z + h), this.p(x, y + d, z + h)];
    const L = [this.p(x, y + d, z), this.p(x + w, y + d, z), this.p(x + w, y + d, z + h), this.p(x, y + d, z + h)];
    const R = [this.p(x + w, y, z), this.p(x + w, y + d, z), this.p(x + w, y + d, z + h), this.p(x + w, y, z + h)];
    const size = Math.max(w, d, h) * this.s;
    const sh = (c.shadow ?? (this.ground && z === 0)) && !flat ? this.shadow(x, y, z, w, d) : '';
    return (
      sh + '<g' + (cls ? ' class="' + cls + '"' : '') + st + '>' +
      '<polygon points="' + pts(L) + '" fill="' + left + '"/>' +
      '<polygon points="' + pts(R) + '" fill="' + right + '"/>' +
      '<polygon points="' + pts(T) + '" fill="' + top + '"/>' +
      (flat || this.plain || size < 5 ? '' : this.shade(T, L, R, size > 26)) +
      '</g>'
    );
  }

  /** Radios de la elipse de un círculo horizontal de radio r. */
  er(r: number): P {
    return [r * Math.SQRT2 * COS * this.s, r * Math.SQRT2 * SIN * this.s];
  }

  ellipse(x: number, y: number, z: number, r: number, fill: string, extra = '') {
    const [cx, cy] = this.p(x, y, z);
    const [rx, ry] = this.er(r);
    return '<ellipse cx="' + f(cx) + '" cy="' + f(cy) + '" rx="' + f(rx) + '" ry="' + f(ry) + '" fill="' + fill + '" ' + extra + '/>';
  }

  /** Cilindro vertical: cuerpo con degradado y cara superior. */
  cyl(x: number, y: number, z: number, r: number, h: number, body: string, top: string, extra = '') {
    const [cx, by] = this.p(x, y, z);
    const ty = by - h * this.s;
    const [rx, ry] = this.er(r);
    const d =
      'M' + f(cx - rx) + ' ' + f(ty) + 'L' + f(cx - rx) + ' ' + f(by) +
      'A' + f(rx) + ' ' + f(ry) + ' 0 0 0 ' + f(cx + rx) + ' ' + f(by) +
      'L' + f(cx + rx) + ' ' + f(ty) + 'Z';
    const big = rx > 3 && !this.plain;
    const sh = this.ground && z === 0 && big ? '<ellipse cx="' + f(cx + rx * 0.35) + '" cy="' + f(by + ry * 0.3) + '" rx="' + f(rx * 1.25) + '" ry="' + f(ry * 1.25) + '" fill="#0b1426" opacity=".3" filter="url(#m-soft)"/>' : '';
    const e = '<ellipse cx="' + f(cx) + '" cy="' + f(ty) + '" rx="' + f(rx) + '" ry="' + f(ry) + '"';
    return (
      sh + '<g ' + extra + '><path d="' + d + '" fill="' + body + '"/>' +
      (big ? '<path d="' + d + '" fill="url(#m-cyl)"/>' : '') +
      e + ' fill="' + top + '"/>' +
      (big ? e + ' fill="url(#m-cap)"/>' + '<path d="M' + f(cx - rx) + ' ' + f(ty) + 'A' + f(rx) + ' ' + f(ry) + ' 0 0 0 ' + f(cx + rx) + ' ' + f(ty) + '" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".9"/>' : '') +
      '</g>'
    );
  }

  /** Círculo en un plano vertical perpendicular al eje x (tubos horizontales a lo largo de x). */
  ringX(x: number, y: number, z: number, r: number, n = 28): P[] {
    const out: P[] = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      out.push(this.p(x, y + Math.cos(t) * r, z + Math.sin(t) * r));
    }
    return out;
  }

  ringY(x: number, y: number, z: number, r: number, n = 28): P[] {
    const out: P[] = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      out.push(this.p(x + Math.cos(t) * r, y, z + Math.sin(t) * r));
    }
    return out;
  }

  /** Tubo horizontal a lo largo de x, de x0 a x1 (x1 > x0). La tapa visible es la de x1. */
  tubeX(x0: number, x1: number, y: number, z: number, r: number, body: string, cap: string, extra = '') {
    const a = this.ringX(x0, y, z, r);
    const b = this.ringX(x1, y, z, r);
    const hp = pts(hull([...a, ...b]));
    return '<g ' + extra + '><polygon points="' + hp + '" fill="' + body + '"/>' + (r * this.s > 2.5 && !this.plain ? '<polygon points="' + hp + '" fill="url(#m-tube)"/>' : '') +
      '<polygon points="' + pts(b) + '" fill="' + cap + '"/></g>';
  }

  /** Tubo horizontal a lo largo de y, de y0 a y1 (y1 > y0). La tapa visible es la de y1. */
  tubeY(y0: number, y1: number, x: number, z: number, r: number, body: string, cap: string, extra = '') {
    const a = this.ringY(x, y0, z, r);
    const b = this.ringY(x, y1, z, r);
    const hp = pts(hull([...a, ...b]));
    return '<g ' + extra + '><polygon points="' + hp + '" fill="' + body + '"/>' + (r * this.s > 2.5 && !this.plain ? '<polygon points="' + hp + '" fill="url(#m-tube)"/>' : '') +
      '<polygon points="' + pts(b) + '" fill="' + cap + '"/></g>';
  }

  /** Polilínea 3D como atributo d de un path. */
  path(ps: [number, number, number][]) {
    return ps.map(([x, y, z], i) => {
      const [a, b] = this.p(x, y, z);
      return (i ? 'L' : 'M') + f(a) + ' ' + f(b);
    }).join('');
  }
}

/** Envolvente convexa (cadena monótona). */
/** Rack de servidores isométrico para los SVG de respaldo: gabinete oscuro, servidores apilados con LED y cables de colores. */
export function rackSvg(I: Iso, x: number, y: number, z: number, w = 1.5, d = 1.2, h = 2.7): string {
  let o = I.box(x, y, z, w, d, h, { top: '#2c3d66', left: '#16213c', right: '#1f2d4f' });
  const e = 0.012, n = 4, top = z + h - 0.22, bot = z + 0.2, uh = (top - bot) / n;
  const leds = ['#2fdf6a', '#3aa0ff', '#cccf07'];
  for (let i = 0; i < n; i++) {
    const z0 = bot + i * uh + uh * 0.14, z1 = bot + (i + 1) * uh - uh * 0.14;
    // cara izquierda (y + d) y cara derecha (x + w)
    o += I.poly([[x + 0.16, y + d + e, z0], [x + w - 0.16, y + d + e, z0], [x + w - 0.16, y + d + e, z1], [x + 0.16, y + d + e, z1]], i === n - 1 ? '#2a3856' : '#0d1526');
    o += I.poly([[x + w + e, y + 0.16, z0], [x + w + e, y + d - 0.16, z0], [x + w + e, y + d - 0.16, z1], [x + w + e, y + 0.16, z1]], i === n - 1 ? '#2a3856' : '#0d1526');
    for (let k = 0; k < 3; k++) {
      const [ax, ay] = I.p(x + w - 0.3 - k * 0.13, y + d + e, (z0 + z1) / 2);
      const [bx, by] = I.p(x + w + e, y + 0.3 + k * 0.13, (z0 + z1) / 2);
      o += '<circle cx="' + f(ax) + '" cy="' + f(ay) + '" r="1.3" fill="' + leds[k] + '"/><circle cx="' + f(bx) + '" cy="' + f(by) + '" r="1.3" fill="' + leds[k] + '"/>';
    }
  }
  // cables de colores colgando por el frente
  const cols = ['#2f7fd6', '#d6b52f', '#d64f4f', '#3fae5a'];
  cols.forEach((c, i) => {
    const [ax, ay] = I.p(x + 0.3 + i * 0.28, y + d + e, top - 0.05);
    const [bx, by] = I.p(x + 0.45 + i * 0.22, y + d + e, bot + 0.1);
    o += '<path d="M' + f(ax) + ' ' + f(ay) + ' Q ' + f(ax - 6 + i * 4) + ' ' + f((ay + by) / 2 + 8) + ' ' + f(bx) + ' ' + f(by) + '" stroke="' + c + '" stroke-width="1.4" fill="none"/>';
  });
  return o;
}

export function hull(points: P[]): P[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: P[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: P[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

/** Pseudoaleatorio determinista para texturas reproducibles entre builds. */
export function rng(seed = 7) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Patrón QR estilizado (decorativo): 3 marcas de posición + módulos deterministas. */
export function qrCells(n = 13, seed = 11): boolean[][] {
  const r = rng(seed);
  const g: boolean[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => r() > 0.52));
  const finder = (ox: number, oy: number) => {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++) {
        const edge = i === 0 || j === 0 || i === 4 || j === 4;
        const core = i === 2 && j === 2;
        g[oy + i][ox + j] = edge || core;
      }
    for (let i = -1; i <= 5; i++)
      for (let j = -1; j <= 5; j++) {
        const yy = oy + i, xx = ox + j;
        if ((i === -1 || j === -1 || i === 5 || j === 5) && yy >= 0 && xx >= 0 && yy < n && xx < n) g[yy][xx] = false;
      }
  };
  finder(0, 0);
  finder(n - 5, 0);
  finder(0, n - 5);
  return g;
}
