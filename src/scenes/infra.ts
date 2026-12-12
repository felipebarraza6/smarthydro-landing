import { Iso, pts } from '../lib/iso';
import { PAL, faces } from '../lib/material';

/** Cadena de datos en 5 estaciones isométricas: sensor, logger, transmisión, Ikolu, DGA y cliente. */
export function infraScene() {
  const I = new Iso(19, 112, 118);
  const g: string[] = [];
  const navy = { top: '#2d4a85', left: '#203562', right: '#16264a' };
  g.push('<polygon points="' + pts([I.p(0.4, 0.4, -1.2), I.p(27, 0.2, -1.2), I.p(27, 6.2, -1.2), I.p(0.4, 6.2, -1.2)]) + '" fill="#050b18" opacity=".6" filter="url(#m-softer)"/>');
  g.push(I.box(0, 0, -0.7, 26, 5, 0.7, { top: '#1d3157', left: '#16264a', right: '#0f1b33' }));
  const X = [2.6, 7.8, 13, 18.2, 23.4], Y = 2.5;
  for (const cx of X) g.push(I.box(cx - 1.8, Y - 1.8, 0, 3.6, 3.6, 0.35, navy));
  const z0 = 0.35;
  // 1 sensor: tubería con caudalímetro
  let c = X[0];
  g.push(I.tubeX(c - 1.7, c + 1.7, Y, z0 + 0.8, 0.28, '#b3c0d6', '#e1e7f1') + I.tubeX(c - 0.55, c + 0.55, Y, z0 + 0.8, 0.5, PAL.navy, '#3d5c99') + I.box(c - 0.35, Y - 0.3, z0 + 1.3, 0.7, 0.6, 0.55, faces(PAL.white)) + I.poly([[c - 0.25, Y + 0.31, z0 + 1.45], [c + 0.25, Y + 0.31, z0 + 1.45], [c + 0.25, Y + 0.31, z0 + 1.7], [c - 0.25, Y + 0.31, z0 + 1.7]], PAL.accent, 'class="glow"'));
  // 2 logger
  c = X[1];
  g.push(I.cyl(c + 0.6, Y + 0.6, z0, 0.09, 3.2, '#5d6f93', '#8e9bb3') + I.box(c - 0.55, Y + 0.25, z0 + 1, 1.1, 0.6, 1.4, { ...faces(PAL.white), stroke: PAL.navy, sw: 0.8 }) + I.poly([[c - 0.7, Y - 0.6, z0 + 3.2], [c + 0.6, Y - 0.6, z0 + 3.2], [c + 0.6, Y + 0.4, z0 + 2.8], [c - 0.7, Y + 0.4, z0 + 2.8]], PAL.navy, 'stroke="#8e9bb3"'));
  const [lx, ly] = I.p(c + 0.3, Y + 0.86, z0 + 2.1);
  g.push('<circle class="led glow" cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="2.6" fill="' + PAL.ok + '"/>');
  // 3 transmisión: torre
  c = X[2];
  g.push('<path d="' + I.path([[c - 0.7, Y - 0.7, z0], [c, Y, z0 + 4.6], [c + 0.7, Y + 0.7, z0]]) + I.path([[c - 0.45, Y - 0.45, z0 + 1.6], [c + 0.45, Y + 0.45, z0 + 1.6]]) + I.path([[c - 0.25, Y - 0.25, z0 + 3], [c + 0.25, Y + 0.25, z0 + 3]]) + '" stroke="#b3c0d6" stroke-width="2" fill="none" stroke-linejoin="round"/>');
  g.push(I.box(c - 0.15, Y - 0.15, z0 + 4.4, 0.3, 0.3, 0.5, { top: PAL.accent, left: PAL.accentL, right: PAL.accentR }));
  const [tx, ty] = I.p(c, Y, z0 + 4.7);
  for (let i = 0; i < 3; i++) g.push('<circle class="inf-sig" cx="' + tx.toFixed(1) + '" cy="' + ty.toFixed(1) + '" r="10" fill="none" stroke="' + PAL.accent + '" stroke-width="1.4" style="--sd:' + (i * 0.7) + 's"/>');
  // 4 Ikolu: servidores
  c = X[3];
  for (let k = 0; k < 3; k++) {
    g.push(I.box(c - 1.1, Y - 1.1, z0 + k * 0.85, 2.2, 2.2, 0.75, { top: '#3d5c99', left: '#203562', right: '#16264a', shadow: k === 0 }));
    g.push(I.poly([[c - 0.9, Y + 1.11, z0 + k * 0.85 + 0.3], [c + 0.6, Y + 1.11, z0 + k * 0.85 + 0.3], [c + 0.6, Y + 1.11, z0 + k * 0.85 + 0.42], [c - 0.9, Y + 1.11, z0 + k * 0.85 + 0.42]], PAL.accent, 'class="glow"'));
  }
  // 5 DGA y cliente: reportes apilados con sello
  c = X[4];
  for (let k = 0; k < 4; k++) g.push(I.box(c - 1 + k * 0.08, Y - 1.2 - k * 0.05, z0 + k * 0.16, 1.7, 2.2, 0.12, { ...faces(PAL.white), shadow: k === 0 }));
  g.push('<path d="' + I.path([[c - 0.6, Y - 0.6, z0 + 0.66], [c + 0.4, Y - 0.6, z0 + 0.66]]) + I.path([[c - 0.6, Y - 0.1, z0 + 0.66], [c + 0.4, Y - 0.1, z0 + 0.66]]) + '" stroke="#8e9bb3" stroke-width="1.4"/>');
  g.push(I.cyl(c + 0.55, Y + 0.6, z0 + 0.64, 0.45, 0.2, PAL.accentL, PAL.accent));
  // recorrido de los datos
  const P = X.map((x, i) => I.p(x, Y, z0 + [1.9, 2.9, 4.9, 2.9, 1.2][i]));
  let d = 'M' + P[0][0].toFixed(1) + ' ' + P[0][1].toFixed(1);
  for (let i = 1; i < P.length; i++) { const mx = (P[i - 1][0] + P[i][0]) / 2, my = Math.min(P[i - 1][1], P[i][1]) - 34; d += ' Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + P[i][0].toFixed(1) + ' ' + P[i][1].toFixed(1); }
  g.push('<path id="inf-route" d="' + d + '" fill="none" stroke="' + PAL.accent + '" stroke-opacity=".55" stroke-width="1.6" stroke-dasharray="4 6"/>');
  for (let i = 0; i < 5; i++) g.push('<circle r="4.5" fill="' + PAL.accent + '" class="glow"><animateMotion dur="6s" begin="-' + (i * 1.2) + 's" repeatCount="indefinite"><mpath href="#inf-route"/></animateMotion></circle>');
  // números de estación (en pantalla, sin deformar)
  X.forEach((x, i) => {
    const [a, b] = I.p(x - 1.8, Y + 1.8, 0);
    g.push('<g aria-hidden="true"><circle cx="' + (a + 6).toFixed(1) + '" cy="' + (b + 24).toFixed(1) + '" r="12" fill="' + PAL.accent + '"/><text x="' + (a + 6).toFixed(1) + '" y="' + (b + 28.5).toFixed(1) + '" text-anchor="middle" font-size="13" font-weight="900" font-family="Lato, sans-serif" fill="' + PAL.deep + '">' + (i + 1) + '</text></g>');
  });
  return g.join('');
}
