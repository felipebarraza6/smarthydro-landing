import { Iso, pts, rng, rackSvg } from '../lib/iso';

export type Stop = { id: string; short: string; title: string; body: string; c: [number, number]; w: number; k: { x: number; y: number; t: string; side: number }[] };

const W = 30;
const I = new Iso(W, 300, 120);
const r = rng(21);
const f = (n: number) => n.toFixed(1);

/** Paradas del recorrido: punto 3D al centro y ancho visible (unidades isométricas). */
const STOPS: { id: string; short: string; title: string; body: string; at: [number, number, number]; w: number; callouts: [[number, number, number], string, number?][] }[] = [
  { id: 'pozo', short: 'Captación', title: 'Así se mide un punto de captación', body: 'Una captación subterránea en corte: arriba lo que se opera, abajo el agua subterránea. Recorra cada equipo en el orden en que el agua lo atraviesa.', at: [6, 4, -3], w: 58, callouts: [] },
  { id: 'acuifero', short: 'Acuífero', title: 'El agua subterránea', body: 'El agua está en las capas de grava y arena del acuífero. Entra a la captación por la rejilla de la entubación y se acumula hasta el nivel estático.', at: [5.6, 8, -10], w: 22, callouts: [[[3, 8, -6], 'Nivel estático'], [[6.75, 8, -11], 'Rejilla', 1], [[2.5, 8, -11], 'Acuífero']] },
  { id: 'bomba', short: 'Bomba', title: 'Bomba sumergible al fondo', body: 'Sumergida bajo el nivel del agua, en la parte baja de la captación. Impulsa el agua por la columna hasta la superficie.', at: [6, 8, -12.6], w: 13, callouts: [[[6.3, 8, -12.9], 'Bomba sumergible', 1], [[5.7, 8, -13.6], 'Motor']] },
  { id: 'nivel', short: 'Nivel', title: 'Nivel del agua y sensor de nivel', body: 'La sonda cuelga de su cable bajo el nivel dinámico y mide la columna de agua sobre ella. El logger la convierte en profundidad del nivel.', at: [6.2, 8, -8.6], w: 14, callouts: [[[6.45, 8, -10.3], 'Sensor de nivel', 1], [[5.3, 8, -7.2], 'Nivel dinámico']] },
  { id: 'columna', short: 'Columna', title: 'Columna de impulsión', body: 'La tubería que sube el agua desde la bomba hasta el cabezal. Ese flujo es el que registra el caudalímetro en superficie.', at: [6, 8, -3.2], w: 15, callouts: [[[6.1, 8, -3], 'Columna de impulsión', 1]] },
  { id: 'cabezal', short: 'Cabezal', title: 'Cabezal de la captación', body: 'La placa y la brida sellan la captación. Por el centro sale la columna; por un costado baja el cable del sensor de nivel.', at: [6.3, 7.4, 0.9], w: 12, callouts: [[[6.6, 7.4, 0.4], 'Brida del cabezal', 1], [[6, 7.4, 1.7], 'Salida de la columna']] },
  { id: 'caudalimetro', short: 'Caudalímetro', title: 'Caudalímetro en la descarga', body: 'Electromagnético, montado en la cañería de descarga. Mide caudal instantáneo y volumen totalizado sin intervenir la captación.', at: [8.6, 7.4, 1.8], w: 12, callouts: [[[8.6, 7.4, 2.75], 'Caudalímetro', 1]] },
  { id: 'logger', short: 'Logger', title: 'Logger con datalogger y QR DGA', body: 'La estación IP67 recibe el caudal y el nivel, los registra con fecha y hora y los respalda. Su etiqueta lleva el código de obra DGA con QR.', at: [3, 5.4, 3], w: 13, callouts: [[[3, 5.6, 3.4], 'Logger IP67', 1], [[3.05, 5.6, 2.1], 'Etiqueta QR DGA'], [[3, 5, 5.3], 'Panel solar', 1]] },
  { id: 'senal', short: 'Ikolu y DGA', title: 'De la estación a Ikolu y la DGA', body: 'El logger transmite a Ikolu por red celular, red local o satélite. Ikolu valida, respalda y envía a la DGA según la Resolución N.º 1.238.', at: [6, 2, 5], w: 34, callouts: [] },
];

export function journeyScene() {
  const g: string[] = [];
  const D = 8, X = 12, Z = -14;
  // Sombra suave del bloque
  const sh = [I.p(0.6, 0.6, Z - 0.4), I.p(X + 1.2, 0.6, Z - 0.4), I.p(X + 1.2, D + 1.2, Z - 0.4), I.p(0.6, D + 1.2, Z - 0.4)];
  g.push('<polygon points="' + pts(sh) + '" fill="#050b18" opacity=".45" filter="url(#j-blur)"/>');
  // Estratos (cara superior oculta salvo la última)
  const strata: [number, number, string, string, string?][] = [
    [Z, -6, 'url(#j-aq-l)', 'url(#j-aq-r)'],
    [-6, -3, '#b99a72', '#a08460'],
    [-3, -0.45, '#8a6a52', '#745743'],
    [-0.45, 0, '#6e9b7d', '#5a8468'],
  ];
  for (const [z0, z1, l, rr] of strata) g.push(I.box(0, 0, z0, X, D, z1 - z0, { top: '#8cb79a', left: l, right: rr }));
  // Textura de grava en el acuífero (cara frontal y derecha)
  let grav = '';
  for (let i = 0; i < 160; i++) {
    const front = i % 2 === 0;
    const a = r() * (front ? X : D), z = Z + 0.3 + r() * 7.4;
    if (front && a > 4.9 && a < 7.1) continue;
    const [x, y] = front ? I.p(a, D, z) : I.p(X, a, z);
    grav += '<ellipse cx="' + f(x) + '" cy="' + f(y) + '" rx="' + f(1.4 + r() * 2.6) + '" ry="' + f(1 + r() * 1.6) + '" fill="' + (r() > 0.5 ? '#6f8197' : '#8fa2b8') + '" opacity=".55"/>';
  }
  let sand = '';
  for (let i = 0; i < 120; i++) {
    const front = i % 2 === 0;
    const a = r() * (front ? X : D), z = -5.8 + r() * 5.2;
    if (front && a > 4.9 && a < 7.1) continue;
    const [x, y] = front ? I.p(a, D, z) : I.p(X, a, z);
    sand += '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(0.6 + r()) + '" fill="#3d2c22" opacity=".18"/>';
  }
  g.push(grav + sand);
  // Nivel estático en las caras
  g.push('<path d="' + I.path([[0, D, -6], [4.9, D, -6]]) + 'M' + I.path([[7.1, D, -6], [X, D, -6], [X, 0, -6]]).slice(1) + '" stroke="#bfe9ff" stroke-width="1.6" stroke-dasharray="6 5" fill="none" opacity=".9"/>');
  // Pasto: parches y matas
  let tex = '';
  for (let i = 0; i < 40; i++) {
    const x = 0.4 + r() * 11, y = 0.4 + r() * 7, w = 0.5 + r() * 1.2;
    tex += I.poly([[x, y, 0], [x + w, y, 0], [x + w, y + w * 0.6, 0], [x, y + w * 0.6, 0]], r() > 0.5 ? '#9cc6a8' : '#7eab8c', 'opacity=".5"');
  }
  for (let i = 0; i < 90; i++) {
    const [a, b] = I.p(0.3 + r() * 11.4, 0.3 + r() * 7.4, 0);
    tex += '<path d="M' + f(a - 1.6) + ' ' + f(b) + 'l1.6 -3.2 1.6 3.2" fill="none" stroke="#5a8a6b" stroke-width=".9" opacity=".7" stroke-linecap="round"/>';
  }
  g.push(tex);
  // ——— Pozo en corte (plano y = D) ———
  const cx0 = 4.9, cx1 = 7.1, wx = 6;
  const face = (x0: number, x1: number, z0: number, z1: number, fill: string, extra = '') => I.poly([[x0, D, z0], [x1, D, z0], [x1, D, z1], [x0, D, z1]], fill, extra);
  g.push(face(cx0, cx1, Z, 0, '#0c1830'));
  g.push(face(cx0 + 0.25, cx1 - 0.25, Z, 0, 'url(#j-shaft)'));
  const clip = '<clipPath id="j-clip"><polygon points="' + pts([I.p(cx0 + 0.25, D, Z), I.p(cx1 - 0.25, D, Z), I.p(cx1 - 0.25, D, 0), I.p(cx0 + 0.25, D, 0)]) + '"/></clipPath>';
  const [s0x, s0y] = I.p(cx0 - 0.5, D, -7);
  let wave = 'M' + f(s0x - 60) + ' ' + f(s0y);
  for (let i = 0; i < 10; i++) wave += ' q7.5 -4 15 0 t15 0';
  const [bx, by] = I.p(cx1, D, Z);
  wave += ' L' + f(bx + 200) + ' ' + f(by + 140) + ' L' + f(s0x - 60) + ' ' + f(by + 140) + 'Z';
  let bub = '';
  for (let i = 0; i < 16; i++) {
    const [x, y] = I.p(5.3 + r() * 1.4, D, -13.6 + r() * 5);
    bub += '<circle class="bub" cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(1 + r() * 2) + '" style="--bd:' + f(r() * 4) + 's;--bh:' + f(40 + r() * 90) + 'px"/>';
  }
  let inflow = '';
  for (let k = 0; k < 6; k++) {
    const z = -12.8 + k * 0.7;
    const L = I.p(cx0 - 0.9, D, z), R = I.p(cx0 + 0.1, D, z);
    inflow += '<path class="inflow" style="--id:' + f(k * 0.3) + 's" d="M' + f(L[0]) + ' ' + f(L[1]) + 'L' + f(R[0]) + ' ' + f(R[1]) + '" stroke="#bfe9ff" stroke-width="1.6" stroke-linecap="round" marker-end="url(#j-arrow)"/>';
  }
  g.push(clip + '<g clip-path="url(#j-clip)"><path class="wave" d="' + wave + '" fill="url(#j-water)"/>' + bub + '</g>' + inflow);
  // Entubación con rejilla
  g.push(face(cx0 + 0.1, cx0 + 0.25, Z, 0.25, 'url(#j-casing)') + face(cx1 - 0.25, cx1 - 0.1, Z, 0.25, 'url(#j-casing)'));
  let slots = '';
  for (let z = -13.4; z < -9; z += 0.35) for (const x of [cx0 + 0.17, cx1 - 0.17]) {
    const a = I.p(x, D, z), b = I.p(x, D, z + 0.18);
    slots += '<path d="M' + f(a[0]) + ' ' + f(a[1]) + 'L' + f(b[0]) + ' ' + f(b[1]) + '" stroke="#1b2a47" stroke-width="2"/>';
  }
  g.push(slots);
  // Columna, bomba, sensor
  g.push(face(5.86, 6.14, -12.2, 0.4, 'url(#j-pipe)'));
  g.push('<path class="flow-up" d="' + I.path([[wx, D, -12.2], [wx, D, 0.3]]) + '" stroke="#bfe9ff" stroke-width="2.2" fill="none" stroke-linecap="round"/>');
  g.push(face(5.62, 6.38, -13.2, -12.2, 'url(#j-pump)', 'rx="4"') + face(5.7, 6.3, -13.75, -13.2, '#3a4a66'));
  for (let k = 0; k < 4; k++) g.push('<path d="' + I.path([[5.62, D, -12.4 - k * 0.22], [6.38, D, -12.4 - k * 0.22]]) + '" stroke="#e5e88a" stroke-width="1.2" opacity=".8"/>');
  g.push('<path d="' + I.path([[6.55, D, 0.2], [6.55, D, -10]]) + '" stroke="#16264a" stroke-width="1.4"/>');
  g.push(face(6.45, 6.65, -10.6, -10, '#f4f6fa', 'stroke="#16264a" stroke-width="1"') + face(6.45, 6.65, -10.6, -10.45, '#cccf07'));
  // Nivel dinámico
  g.push('<path d="' + I.path([[cx0 + 0.25, D, -7], [cx1 - 0.25, D, -7]]) + '" stroke="#e8f8ff" stroke-width="1.4"/>');
  // ——— Superficie ———
  const hy = 7.4;
  // Cables por el suelo: caudalímetro y sensor hacia el logger
  g.push('<path d="' + I.path([[6.55, hy, 0.02], [3.3, hy, 0.02], [3.3, 5.9, 0.02]]) + '" stroke="#16264a" stroke-width="1" stroke-dasharray="2 3" fill="none" opacity=".55"/>');
  g.push('<path d="' + I.path([[8.6, 6.9, 0.02], [8.6, 6.2, 0.02], [3.6, 6.2, 0.02]]) + '" stroke="#16264a" stroke-width="1" stroke-dasharray="2 3" fill="none" opacity=".55"/>');
  // Logger (poste, gabinete, panel solar)
  const lx = 3, ly = 5;
  g.push(I.ellipse(lx, ly, 0, 0.6, '#0a1a12', 'opacity=".25" filter="url(#j-blur)"'));
  g.push(I.cyl(lx, ly, 0, 0.35, 0.12, '#7c8fb3', '#c3cee2') + I.cyl(lx, ly, 0.12, 0.08, 5, 'url(#j-pole)', '#e1e7f1'));
  g.push(I.box(lx - 0.55, ly + 0.12, 1.7, 1.1, 0.48, 1.45, { top: '#f7f9fc', left: '#e9eef5', right: '#c3cee2' }));
  g.push(I.poly([[lx - 0.5, ly + 0.6, 1.75], [lx + 0.5, ly + 0.6, 1.75], [lx + 0.5, ly + 0.6, 3.1], [lx - 0.5, ly + 0.6, 3.1]], 'none', 'stroke="#c3cee2" stroke-width="1"'));
  // QR en la puerta
  let qr = I.poly([[lx - 0.42, ly + 0.6, 1.85], [lx - 0.02, ly + 0.6, 1.85], [lx - 0.02, ly + 0.6, 2.35], [lx - 0.42, ly + 0.6, 2.35]], '#fff', 'stroke="#16264a" stroke-width=".6"');
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) if ((i * 7 + j * 3) % 3 !== 0 || (i % 4 === 0 && j % 3 === 0)) {
    const x = lx - 0.38 + j * 0.085, z = 1.9 + i * 0.085;
    qr += I.poly([[x, ly + 0.6, z], [x + 0.07, ly + 0.6, z], [x + 0.07, ly + 0.6, z + 0.07], [x, ly + 0.6, z + 0.07]], '#16264a');
  }
  g.push(qr + I.ellipse(lx + 0.35, ly + 0.6, 2.9, 0.05, '#7CFF9B', 'class="led"'));
  g.push('<path d="' + I.path([[lx + 0.3, ly + 0.36, 3.15], [lx + 0.3, ly + 0.36, 4.2]]) + '" stroke="#16264a" stroke-width="2.2" stroke-linecap="round"/>');
  g.push(I.poly([[lx - 1.1, ly - 0.8, 5.5], [lx + 0.9, ly - 0.8, 5.5], [lx + 0.9, ly + 0.55, 4.8], [lx - 1.1, ly + 0.55, 4.8]], 'url(#j-solar)', 'stroke="#e1e7f1" stroke-width="1.2"'));
  for (let k = 1; k < 4; k++) g.push('<path d="' + I.path([[lx - 1.1 + k * 0.5, ly - 0.8, 5.5], [lx - 1.1 + k * 0.5, ly + 0.55, 4.8]]) + '" stroke="#5d7bb8" stroke-width=".8"/>');
  const [ax, ay] = I.p(lx + 0.3, ly + 0.36, 4.25);
  for (let i = 0; i < 3; i++) g.push('<circle class="sig" cx="' + f(ax) + '" cy="' + f(ay) + '" r="12" fill="none" stroke="#cccf07" stroke-width="1.6" style="--sd:' + i * 0.7 + 's"/>');
  // Cabezal
  g.push(I.ellipse(6, hy, 0, 1, '#0a1a12', 'opacity=".22" filter="url(#j-blur)"'));
  g.push(I.cyl(6, hy, 0, 0.95, 0.18, '#6d7fa3', '#b3c0d6') + I.cyl(6, hy, 0.18, 0.78, 0.22, 'url(#j-metal)', '#dbe3f0'));
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    const [x, y] = I.p(6 + Math.cos(t) * 0.68, hy + Math.sin(t) * 0.68, 0.4);
    g.push('<circle cx="' + f(x) + '" cy="' + f(y) + '" r="2.2" fill="#5d6f93"/>');
  }
  g.push(I.cyl(6, hy, 0.4, 0.2, 1.3, 'url(#j-metal)', '#e1e7f1') + I.cyl(6, hy, 1.55, 0.27, 0.35, 'url(#j-metal)', '#e1e7f1'));
  // Descarga hacia el estanque (a lo largo de x)
  const pz = 1.72;
  g.push(I.tubeX(6, 10.4, hy, pz, 0.2, 'url(#j-pipeh)', '#e1e7f1'));
  g.push('<path class="flow" d="' + I.path([[6.2, hy, pz + 0.12], [10.3, hy, pz + 0.12]]) + '" stroke="#7fd6ff" stroke-width="2.6" fill="none" stroke-linecap="round"/>');
  // Válvula
  g.push(I.tubeX(7, 7.35, hy, pz, 0.3, '#5d6f93', '#9fb0cf') + I.cyl(7.17, hy, pz + 0.3, 0.05, 0.4, '#5d6f93', '#9fb0cf') + I.ellipse(7.17, hy, pz + 0.72, 0.22, '#a3322f'));
  // Caudalímetro
  g.push(I.ellipse(8.6, hy, 0, 0.7, '#0a1a12', 'opacity=".18" filter="url(#j-blur)"'));
  g.push(I.tubeX(8.05, 8.2, hy, pz, 0.36, '#5d6f93', '#9fb0cf') + I.tubeX(8.2, 9.0, hy, pz, 0.3, 'url(#j-meter)', '#2d4a85') + I.tubeX(9.0, 9.15, hy, pz, 0.36, '#5d6f93', '#9fb0cf'));
  g.push(I.cyl(8.6, hy, pz + 0.3, 0.09, 0.2, '#8e9bb3', '#c9d3e3') + I.box(8.3, hy - 0.28, pz + 0.48, 0.6, 0.56, 0.5, { top: '#f7f9fc', left: '#e9eef5', right: '#c3cee2' }));
  g.push(I.poly([[8.36, hy + 0.28, pz + 0.56], [8.84, hy + 0.28, pz + 0.56], [8.84, hy + 0.28, pz + 0.9], [8.36, hy + 0.28, pz + 0.9]], '#0f1b33') + I.poly([[8.42, hy + 0.28, pz + 0.66], [8.78, hy + 0.28, pz + 0.66], [8.78, hy + 0.28, pz + 0.8], [8.42, hy + 0.28, pz + 0.8]], '#cccf07', 'class="lcd"'));
  // Estanque
  g.push(I.cyl(11, hy - 0.2, 0, 0.85, 1.9, 'url(#j-tank)', '#c9d3e3') + I.ellipse(11, hy - 0.2, 1.9, 0.72, 'url(#j-water)', 'class="tank-water"') + I.ellipse(11, hy - 0.2, 1.9, 0.72, 'url(#m-caustic)', 'opacity=".6"'));
  for (let i = 0; i < 2; i++) g.push(I.ellipse(11, hy - 0.2, 1.9, 0.5, 'none', 'class="rip" stroke="#e8f8ff" stroke-width="1" style="--rd:' + i * 1.2 + 's"'));
  // Ikolu y DGA
  const node = (x: number, y: number, z: number, label: string, accent: boolean) => {
    const [nx, ny] = I.p(x, y, z);
    const top = [I.p(x - 1, y - 1, z), I.p(x + 1, y - 1, z), I.p(x + 1, y + 1, z), I.p(x - 1, y + 1, z)];
    return '<g class="jnode">' + I.box(x - 1, y - 1, z - 0.35, 2, 2, 0.35, { top: accent ? '#cccf07' : '#2d4a85', left: accent ? '#a8ab05' : '#203562', right: accent ? '#8c8f04' : '#16264a' }) +
      '<polygon points="' + pts(top) + '" fill="none" stroke="rgba(255,255,255,.35)"/>' +
      '<text x="' + f(nx) + '" y="' + f(ny + 5) + '" text-anchor="middle" font-size="16" font-weight="900" fill="' + (accent ? '#16264a' : '#fff') + '" font-family="Lato, sans-serif">' + label + '</text></g>';
  };
  const [ix, iy] = I.p(3, 1.5, 9);
  const [dx, dy] = I.p(10, 0.5, 11);
  g.push('<path id="j-up" d="M' + f(ax) + ' ' + f(ay - 8) + ' C ' + f(ax - 20) + ' ' + f(ay - 120) + ', ' + f(ix) + ' ' + f(iy + 80) + ', ' + f(ix) + ' ' + f(iy + 12) + '" fill="none" stroke="rgba(204,207,7,.55)" stroke-width="1.5" stroke-dasharray="3 6"/>');
  g.push('<path id="j-dga" d="M' + f(ix + 30) + ' ' + f(iy - 6) + ' Q ' + f((ix + dx) / 2) + ' ' + f(Math.min(iy, dy) - 60) + ' ' + f(dx - 30) + ' ' + f(dy - 6) + '" fill="none" stroke="rgba(204,207,7,.55)" stroke-width="1.5" stroke-dasharray="3 6"/>');
  for (let i = 0; i < 3; i++) g.push('<rect class="pkt" width="7" height="7" x="-3.5" y="-3.5" fill="#cccf07"><animateMotion dur="2.6s" begin="-' + i * 0.85 + 's" repeatCount="indefinite"><mpath href="#j-up"/></animateMotion></rect>');
  for (let i = 0; i < 2; i++) g.push('<rect class="pkt" width="7" height="7" x="-3.5" y="-3.5" fill="#fff"><animateMotion dur="2.2s" begin="-' + i * 1.1 + 's" repeatCount="indefinite"><mpath href="#j-dga"/></animateMotion></rect>');
  g.push('<g class="jnode">' + rackSvg(I, 2, 0.5, 7.6, 2, 1.6, 3.2) + '<text x="' + f(ix) + '" y="' + f(I.p(3, 1.3, 10.8)[1] - 8) + '" text-anchor="middle" font-size="16" font-weight="900" fill="#fff" font-family="Lato, sans-serif">Ikolu</text></g>' + node(10, 0.5, 11, 'DGA', true));

  // Llamadas por parada (texto sin deformar, escalado a la cámara)
  const stops: Stop[] = STOPS.map((s) => ({ id: s.id, short: s.short, title: s.title, body: s.body, c: I.p(...s.at), w: s.w * W, k: s.callouts.map(([p, t, side]) => { const [x, y] = I.p(...p); return { x: Math.round(x), y: Math.round(y), t, side: side ? 1 : -1 }; }) }));
  const defs = '<defs>' + clip.replace(/.*/, '') +
    '<filter id="j-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>' +
    '<marker id="j-arrow" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L6 3L0 6z" fill="#bfe9ff"/></marker>' +
    '<linearGradient id="j-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fd0f4"/><stop offset=".25" stop-color="#3aa0d8"/><stop offset="1" stop-color="#1d5f9c"/></linearGradient>' +
    '<linearGradient id="j-shaft" x1="0" x2="1"><stop offset="0" stop-color="#132447"/><stop offset=".5" stop-color="#1d3157"/><stop offset="1" stop-color="#0f1b33"/></linearGradient>' +
    '<linearGradient id="j-aq-l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d8ea6"/><stop offset="1" stop-color="#55657e"/></linearGradient>' +
    '<linearGradient id="j-aq-r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#65758f"/><stop offset="1" stop-color="#424f66"/></linearGradient>' +
    '<linearGradient id="j-casing" x1="0" x2="1"><stop offset="0" stop-color="#e6ebf3"/><stop offset="1" stop-color="#8e9bb3"/></linearGradient>' +
    '<linearGradient id="j-pipe" x1="0" x2="1"><stop offset="0" stop-color="#9fb0cf"/><stop offset=".35" stop-color="#eef2f8"/><stop offset="1" stop-color="#7c8fb3"/></linearGradient>' +
    '<linearGradient id="j-pipeh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef2f8"/><stop offset=".6" stop-color="#b3c0d6"/><stop offset="1" stop-color="#7c8fb3"/></linearGradient>' +
    '<linearGradient id="j-metal" x1="0" x2="1"><stop offset="0" stop-color="#eef2f8"/><stop offset=".55" stop-color="#b3c0d6"/><stop offset="1" stop-color="#6d7fa3"/></linearGradient>' +
    '<linearGradient id="j-pole" x1="0" x2="1"><stop offset="0" stop-color="#e1e7f1"/><stop offset="1" stop-color="#7c8fb3"/></linearGradient>' +
    '<linearGradient id="j-tank" x1="0" x2="1"><stop offset="0" stop-color="#dfe6f0"/><stop offset=".6" stop-color="#b3c0d6"/><stop offset="1" stop-color="#7c8fb3"/></linearGradient>' +
    '<linearGradient id="j-meter" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b5ea3"/><stop offset="1" stop-color="#16264a"/></linearGradient>' +
    '<linearGradient id="j-pump" x1="0" x2="1"><stop offset="0" stop-color="#5d6f93"/><stop offset=".4" stop-color="#c3cee2"/><stop offset="1" stop-color="#3d4f73"/></linearGradient>' +
    '<linearGradient id="j-solar" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2d4a85"/><stop offset="1" stop-color="#0f1b33"/></linearGradient>' +
    '</defs>';
  // Encuadre total
  const all = [I.p(0, 0, 12), I.p(X, 0, 0), I.p(X, D, Z), I.p(0, D, Z), I.p(0, D, 0)];
  const minX = Math.min(...all.map((p) => p[0])) - 60, maxX = Math.max(...all.map((p) => p[0])) + 60;
  const minY = Math.min(...all.map((p) => p[1])) - 60, maxY = Math.max(...all.map((p) => p[1])) + 60;
  return { svg: defs + g.join(''), stops, box: [minX, minY, maxX - minX, maxY - minY] };
}
