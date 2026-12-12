import { Iso, pts, rng } from '../lib/iso';

export function heroScene() {

const I = new Iso(24, 275, 205);
const r = rng(3);
const g: string[] = [];
const G = (...s: string[]) => g.push(...s);

// ——— Bloque de terreno con estratos ———
const strata = [
  [-3, 1, '#3c3a4f', '#2c2b3d'],
  [-2, 0.9, '#5b4d45', '#463b36'],
  [-1.1, 0.8, '#7a6553', '#5f4f43'],
  [-0.3, 0.3, '#6f9a7c', '#567d63'],
] as const;
let terrain = '';
for (const [z, h, l, rr] of strata) terrain += I.box(0, 0, z, 14, 12, h, { top: '#86b294', left: l, right: rr });
// Guijarros en las caras de corte (frontal y derecha)
let peb = '';
for (let i = 0; i < 120; i++) {
  const zz = -3 + r() * 2.6, k = r(), rr = (0.8 + r() * 1.8).toFixed(1);
  const [a, b] = k < 0.55 ? I.p(r() * 14, 12, zz) : I.p(14, r() * 12, zz);
  peb += '<ellipse cx="' + a.toFixed(1) + '" cy="' + b.toFixed(1) + '" rx="' + rr + '" ry="' + (Number(rr) * 0.7).toFixed(1) + '" fill="' + (r() > 0.5 ? '#fff' : '#0b1426') + '" opacity="' + (0.06 + r() * 0.1).toFixed(2) + '"/>';
}
terrain += peb;
// Textura superior: parches y matas estilizadas
let tex = '';
for (let i = 0; i < 26; i++) {
  const x = 0.6 + r() * 12.6, y = 0.6 + r() * 10.6, w = 0.6 + r() * 1.4;
  if (x > 1 && x < 6.2 && y > 7.4 && y < 11.8) continue;
  tex += I.poly([[x, y, 0], [x + w, y, 0], [x + w, y + w * 0.6, 0], [x, y + w * 0.6, 0]], r() > 0.5 ? '#94bea1' : '#7aa688', 'opacity=".55"');
}
for (let i = 0; i < 70; i++) {
  const x = 0.3 + r() * 13.4, y = 0.3 + r() * 11.4;
  if (x > 1 && x < 6.2 && y > 7.4 && y < 11.8) continue;
  const [a, b] = I.p(x, y, 0);
  tex += '<path d="M' + (a - 2).toFixed(1) + ' ' + b.toFixed(1) + 'l2 -4 2 4" fill="none" stroke="#5f8c6e" stroke-width="1.1" stroke-linecap="round"/>';
}
// Terrazas al fondo
const terr = I.box(0, 0, 0, 5.5, 3.2, 0.6, { top: '#93bb9f', left: '#6d8f78', right: '#5d7d68' }) + I.box(0, 0, 0.6, 3, 1.8, 0.5, { top: '#a2c7ad', left: '#77997f', right: '#66876f' });
const tree = (x: number, y: number, z = 0, k = 1) => {
  const [cx, cy] = I.p(x, y, z);
  const s = I.s * k;
  return I.cyl(x, y, z, 0.1 * k, 0.6 * k, '#5b4d45', '#6f5e52') +
    '<polygon points="' + pts([[cx, cy - 2.4 * s], [cx + 0.75 * s, cy - 0.5 * s], [cx, cy - 0.2 * s]]) + '" fill="#3f6f55"/>' +
    '<polygon points="' + pts([[cx, cy - 2.4 * s], [cx - 0.75 * s, cy - 0.5 * s], [cx, cy - 0.2 * s]]) + '" fill="#57906e"/>';
};
// Estanque
const pond = I.poly([[1.4, 7.8, 0], [5.9, 7.8, 0], [5.9, 11.6, 0], [1.4, 11.6, 0]], '#4f7f69') + I.poly([[1.7, 8.1, -0.1], [5.6, 8.1, -0.1], [5.6, 11.3, -0.1], [1.7, 11.3, -0.1]], 'url(#h-water)');
let pondRip = '';
for (let i = 0; i < 3; i++) pondRip += I.ellipse(5.1, 11.0, -0.1, 0.9, 'none', 'class="rip" stroke="#bdeaff" stroke-width="1.2" style="--rd:' + i * 1.1 + 's"');
for (let i = 0; i < 2; i++) pondRip += I.ellipse(3, 9.4, -0.1, 0.7, 'none', 'class="rip" stroke="#bdeaff" stroke-width="1" style="--rd:' + (0.5 + i * 1.6) + 's"');

// ——— Pozo en corte sobre la cara frontal ———
const wx = 10, wy = 11.25, wr = 0.75;
const shaft = I.poly([[wx - wr, 12, -3], [wx + wr, 12, -3], [wx + wr, 12, 0], [wx - wr, 12, 0]], '#0f1b33');
const [sx0, sy0] = I.p(wx - wr, 12, -1.2);
const [sx1] = I.p(wx + wr, 12, -1.2);
const ww = sx1 - sx0;
let wave = 'M' + (sx0 - 40).toFixed(1) + ' ' + sy0.toFixed(1);
for (let i = 0; i < 8; i++) wave += ' q10 -5 20 0 t20 0';
const [bx, by] = I.p(wx - wr, 12, -3);
wave += ' L' + (bx + 140).toFixed(1) + ' ' + (by + 30).toFixed(1) + ' L' + (sx0 - 40).toFixed(1) + ' ' + (by + 30).toFixed(1) + 'Z';
const clip = '<clipPath id="h-shaft"><polygon points="' + pts([I.p(wx - wr, 12, -3), I.p(wx + wr, 12, -3), I.p(wx + wr, 12, 0), I.p(wx - wr, 12, 0)]) + '"/></clipPath>';
let bubbles = '';
for (let i = 0; i < 7; i++) {
  const [x, y] = I.p(wx - 0.5 + r() * 1, 12, -2.8 + r() * 0.6);
  bubbles += '<circle class="bub" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (1 + r() * 1.6).toFixed(1) + '" style="--bd:' + (r() * 3).toFixed(2) + 's"/>';
}
const column = '<path d="' + I.path([[wx, 12, 0], [wx, 12, -2.5]]) + '" stroke="#c9d3e3" stroke-width="5"/>' +
  '<path class="flow-up" d="' + I.path([[wx, 12, -2.5], [wx, 12, 0]]) + '" stroke="#bdeaff" stroke-width="2" fill="none"/>' +
  I.box(wx - 0.22, 11.8, -2.95, 0.44, 0.2, 0.45, { top: '#e1e7f1', left: '#cccf07', right: '#a8ab05' }) +
  '<path d="' + I.path([[wx + 0.45, 12, 0], [wx + 0.45, 12, -2.0]]) + '" stroke="#d5deee" stroke-width="1" stroke-dasharray="2 2"/>' +
  I.box(wx + 0.37, 11.9, -2.25, 0.16, 0.1, 0.25, { top: '#fff', left: '#cccf07', right: '#a8ab05' });

// Cabezal y cara superior del pozo
const head = I.cyl(wx, wy, 0, wr + 0.15, 0.25, '#7c8fb3', '#c3cee2') + I.cyl(wx, wy, 0.25, wr, 0.3, 'url(#h-metal)', '#dbe3f0') +
  I.ellipse(wx, wy, 0.55, wr - 0.12, '#1d3157') + I.ellipse(wx, wy, 0.55, wr - 0.2, 'url(#h-water)', 'class="well-water"');
let headRip = '';
for (let i = 0; i < 3; i++) headRip += I.ellipse(wx, wy, 0.55, 0.45, 'none', 'class="rip rip--well" stroke="#e8f8ff" stroke-width="1" style="--rd:' + i * 0.8 + 's"');
let bolts = '';
for (let i = 0; i < 8; i++) {
  const t = (i / 8) * Math.PI * 2;
  const [x, y] = I.p(wx + Math.cos(t) * (wr + 0.06), wy + Math.sin(t) * (wr + 0.06), 0.25);
  bolts += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.6" fill="#5d6f93"/>';
}
// Columna que sube y descarga horizontal (eje x) hacia el estanque
const pz = 1.9, pr = 0.2;
const riser = I.cyl(wx, wy, 0.55, pr, pz - 0.55, 'url(#h-metal)', '#e1e7f1');
const elbow = I.cyl(wx, wy, pz - 0.1, pr + 0.06, 0.32, '#8e9bb3', '#c9d3e3');
const pipe = I.tubeX(5.7, wx, wy, pz, pr, 'url(#h-pipe)', '#e1e7f1');
const flow = '<path class="flow" d="' + I.path([[wx, wy, pz + 0.02], [5.7, wy, pz + 0.02]]) + '" fill="none" stroke="#7fd6ff" stroke-width="3" stroke-linecap="round"/>';
const [fx, fy] = I.p(5.6, wy, pz - 0.05);
const [px, py] = I.p(5.6, wy, -0.1);
const fall = '<path class="fall" d="M' + fx.toFixed(1) + ' ' + fy.toFixed(1) + ' L' + px.toFixed(1) + ' ' + py.toFixed(1) + '" stroke="#7fd6ff" stroke-width="5" stroke-linecap="round"/>' +
  I.ellipse(5.6, wy, -0.1, 0.35, 'none', 'class="rip" stroke="#e8f8ff" stroke-width="1.2" style="--rd:.2s"');

// Caudalímetro
const meter = I.tubeX(7.1, 7.35, wy, pz, pr + 0.16, '#5d6f93', '#9fb0cf') + I.tubeX(7.35, 8.25, wy, pz, pr + 0.1, '#203562', '#2d4a85') + I.tubeX(8.25, 8.5, wy, pz, pr + 0.16, '#5d6f93', '#9fb0cf') +
  I.box(7.45, wy - 0.3, pz + 0.3, 0.7, 0.6, 0.7, { top: '#e8edf5', left: '#ffffff', right: '#c9d3e3' });
const disp = I.poly([[7.52, wy + 0.3, pz + 0.45], [8.08, wy + 0.3, pz + 0.45], [8.08, wy + 0.3, pz + 0.92], [7.52, wy + 0.3, pz + 0.92]], '#0f1b33');
const [tx, ty] = I.p(7.57, wy + 0.3, pz + 0.6);
const dispText = I.poly([[7.58, wy + 0.3, pz + 0.62], [8.02, wy + 0.3, pz + 0.62], [8.02, wy + 0.3, pz + 0.76], [7.58, wy + 0.3, pz + 0.76]], '#cccf07', 'class="led"');

// Estación (poste, panel solar, gabinete, antena)
const lx = 12.6, ly = 8.4;
const pole = I.cyl(lx, ly, 0, 0.09, 5.2, '#8e9bb3', '#c9d3e3') + I.cyl(lx, ly, 0, 0.35, 0.15, '#7c8fb3', '#c3cee2');
const panel = I.poly([[lx - 1, ly - 0.7, 5.6], [lx + 0.9, ly - 0.7, 5.6], [lx + 0.9, ly + 0.6, 4.9], [lx - 1, ly + 0.6, 4.9]], '#1d3157', 'stroke="#d5deee" stroke-width="1"') +
  '<path d="' + I.path([[lx - 0.05, ly - 0.7, 5.6], [lx - 0.05, ly + 0.6, 4.9]]) + 'M' + I.path([[lx - 1, ly - 0.05, 5.25], [lx + 0.9, ly - 0.05, 5.25]]).slice(1) + '" stroke="#5d7bb8" stroke-width=".8"/>';
const cab = I.box(lx - 0.55, ly + 0.1, 1.9, 1.1, 0.6, 1.5, { top: '#f4f6fa', left: '#ffffff', right: '#cfd8e7' });
const led = I.ellipse(lx + 0.3, ly + 0.7, 3.1, 0.05, '#7CFF9B', 'class="led"');
const qr = I.poly([[lx - 0.4, ly + 0.7, 2.1], [lx - 0.05, ly + 0.7, 2.1], [lx - 0.05, ly + 0.7, 2.6], [lx - 0.4, ly + 0.7, 2.6]], '#16264a');
const ant = '<path d="' + I.path([[lx + 0.35, ly + 0.3, 3.4], [lx + 0.35, ly + 0.3, 4.4]]) + '" stroke="#16264a" stroke-width="2" stroke-linecap="round"/>';
const [ax, ay] = I.p(lx + 0.35, ly + 0.3, 4.45);
let arcs = '';
for (let i = 0; i < 3; i++) arcs += '<circle class="sig" cx="' + ax.toFixed(1) + '" cy="' + ay.toFixed(1) + '" r="14" fill="none" stroke="#cccf07" stroke-width="1.6" style="--sd:' + i * 0.7 + 's"/>';
const [mx, my] = I.p(8.1, wy, pz + 0.4);
const [cx2, cy2] = I.p(lx - 0.3, ly + 0.5, 1.95);
const cable = '<path d="M' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' C ' + (mx + 30).toFixed(1) + ' ' + (my - 50).toFixed(1) + ', ' + (cx2 - 30).toFixed(1) + ' ' + (cy2 + 20).toFixed(1) + ', ' + cx2.toFixed(1) + ' ' + cy2.toFixed(1) + '" stroke="#16264a" stroke-width="1.4" fill="none" stroke-dasharray="3 3"/>';
// Nodo Ikolu flotante y paquetes de datos
const [nx, ny] = I.p(14.5, 1.5, 8.2);
const node = '<g class="node"><polygon points="' + pts([[nx, ny - 22], [nx + 34, ny - 4], [nx, ny + 14], [nx - 34, ny - 4]]) + '" fill="rgba(213,222,238,.16)" stroke="#d5deee" stroke-width="1"/><text x="' + nx.toFixed(1) + '" y="' + (ny + 1).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" font-family="Lato, sans-serif">Ikolu</text></g>';
const dataPath = 'M' + ax.toFixed(1) + ' ' + (ay - 6).toFixed(1) + ' Q ' + (ax + 40).toFixed(1) + ' ' + (ny + 40).toFixed(1) + ' ' + nx.toFixed(1) + ' ' + (ny + 14).toFixed(1);
let packets = '<path id="h-data" d="' + dataPath + '" fill="none" stroke="rgba(204,207,7,.35)" stroke-width="1" stroke-dasharray="2 5"/>';
for (let i = 0; i < 3; i++) packets += '<rect width="5" height="5" x="-2.5" y="-2.5" fill="#cccf07" transform="rotate(45)"><animateMotion dur="2.4s" begin="-' + (i * 0.8) + 's" repeatCount="indefinite" rotate="auto"><mpath href="#h-data"/></animateMotion></rect>';

const hot = (cls: string, x: number, y: number, z: number) => {
  const [a, b] = I.p(x, y, z);
  return '<circle class="hot__ring ' + cls + '" cx="' + a.toFixed(1) + '" cy="' + b.toFixed(1) + '" r="9"/><circle class="hot__dot" cx="' + a.toFixed(1) + '" cy="' + b.toFixed(1) + '" r="4"/>';
};

const [m0x, m0y] = I.p(0, 0, 0);
const far = '<g class="far" aria-hidden="true">' +
  '<polygon points="' + pts([[m0x - 250, m0y + 70], [m0x - 170, m0y - 60], [m0x - 120, m0y - 20], [m0x - 40, m0y - 110], [m0x + 60, m0y - 30], [m0x + 140, m0y - 80], [m0x + 250, m0y + 70]]) + '" fill="url(#h-far)" opacity=".8"/>' +
  '<polygon points="' + pts([[m0x - 250, m0y + 80], [m0x - 200, m0y + 5], [m0x - 90, m0y + 40], [m0x + 20, m0y - 40], [m0x + 120, m0y + 25], [m0x + 200, m0y - 10], [m0x + 250, m0y + 90]]) + '" fill="url(#h-far2)"/>' +
  '<polygon points="' + pts([[m0x - 40, m0y - 110], [m0x - 22, m0y - 96], [m0x - 30, m0y - 92], [m0x - 48, m0y - 100]]) + '" fill="#d5deee" opacity=".35"/>' +
  '</g>';
const base = '<polygon points="' + pts([I.p(0.6, 0.6, -3.4), I.p(15.2, 0.4, -3.4), I.p(15.2, 13, -3.4), I.p(0.6, 13, -3.4)]) + '" fill="#050b18" opacity=".55" filter="url(#m-softer)"/>';
const caus = I.poly([[1.7, 8.1, -0.1], [5.6, 8.1, -0.1], [5.6, 11.3, -0.1], [1.7, 11.3, -0.1]], 'url(#m-caustic)', 'opacity=".7"');
const scene =
  '<defs>' +
  '<linearGradient id="h-water" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5cc3ec"/><stop offset="1" stop-color="#2a7fb8"/></linearGradient>' +
  '<linearGradient id="h-metal" x1="0" x2="1"><stop offset="0" stop-color="#e6ebf3"/><stop offset=".5" stop-color="#b3c0d6"/><stop offset="1" stop-color="#7c8fb3"/></linearGradient>' +
  '<linearGradient id="h-pipe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6ebf3"/><stop offset="1" stop-color="#7c8fb3"/></linearGradient>' +
  '<linearGradient id="h-far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a5688"/><stop offset=".55" stop-color="#2a4372" stop-opacity=".5"/><stop offset="1" stop-color="#16264a" stop-opacity="0"/></linearGradient>' +
  '<linearGradient id="h-far2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#243c69" stop-opacity=".9"/><stop offset="1" stop-color="#16264a" stop-opacity="0"/></linearGradient>' +
  clip + '</defs>' +
  far + '<g class="drop" style="--d:0s">' + base + terrain + tex + '</g>' +
  '<g class="drop" style="--d:.15s">' + terr + tree(0.8, 0.8, 1.1, 0.9) + tree(2.2, 0.6, 1.1, 0.7) + tree(4.3, 1.2, 0.6) + tree(12.4, 1.3) + tree(13.2, 2.6, 0, 0.8) + tree(1, 5.6, 0, 0.9) + tree(8.4, 1.4, 0, 0.7) + '</g>' +
  '<g class="drop" style="--d:.3s">' + pond + caus + pondRip + '</g>' +
  '<g class="drop" style="--d:.45s">' + shaft + '<g clip-path="url(#h-shaft)"><path class="wave" d="' + wave + '" fill="url(#h-water)" opacity=".92"/>' + bubbles + '</g>' + column + '</g>' +
  '<a class="hot drop" style="--d:.6s" href="#recorrido" data-journey="1" aria-label="Recorrer la captación por dentro">' + head + bolts + headRip + riser + elbow + hot('', wx - 0.9, wy + 0.4, 0.6) + '</a>' +
  '<g class="drop" style="--d:.75s">' + pipe + flow + fall + '</g>' +
  '<a class="hot drop" style="--d:.9s" href="#equipos" data-equip="caudalimetro" aria-label="Desarmar el caudalímetro">' + meter + disp + dispText + hot('', 7.8, wy, pz + 1.3) + '</a>' +
  '<g class="drop" style="--d:1s">' + cable + '</g>' +
  '<a class="hot drop" style="--d:1.05s" href="#equipos" data-equip="logger" aria-label="Desarmar el logger">' + pole + cab + led + qr + ant + panel + hot('', lx - 1.1, ly + 0.6, 2.7) + '</a>' +
  '<g class="drop" style="--d:1.3s">' + arcs + packets + node + '</g>';

  return scene;
}
