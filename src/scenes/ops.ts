import { Iso, pts } from '../lib/iso';
import { PAL, faces } from '../lib/material';
export function opsScene() {
  const I = new Iso(26, 220, 120);
  const g: string[] = [];
  g.push(I.box(0, 0, -0.8, 10, 7, 0.8, { top: '#dfe7f1', left: '#b3c0d6', right: '#8e9bb3' }));
  g.push(I.poly([[0.5, 4.5, 0], [4, 4.5, 0], [4, 6.6, 0], [0.5, 6.6, 0]], '#8fb39a'));
  // pozo y descarga
  g.push(I.cyl(6, 5.2, 0, 0.6, 0.4, '#8e9bb3', '#c9d3e3') + I.ellipse(6, 5.2, 0.4, 0.42, '#3fa7d6'));
  g.push(I.cyl(6, 5.2, 0.4, 0.15, 1.1, '#b3c0d6', '#e1e7f1'));
  g.push(I.tubeX(2.5, 6, 5.2, 1.4, 0.15, '#b3c0d6', '#e1e7f1'));
  g.push('<path class="op-flow" d="' + I.path([[6, 5.2, 1.42], [2.5, 5.2, 1.42]]) + '" stroke="#3fa7d6" stroke-width="3" fill="none" stroke-linecap="round"/>');
  g.push(I.tubeX(3.7, 4.6, 5.2, 1.4, 0.28, '#203562', '#2d4a85'));
  g.push(I.box(3.85, 4.95, 1.65, 0.6, 0.5, 0.5, { top: '#f4f6fa', left: '#fff', right: '#cfd8e7' }));
  const [tx, ty] = I.p(3.9, 5.45, 1.75);
  g.push('<g aria-hidden="true"><rect x="' + (tx - 6).toFixed(1) + '" y="' + (ty + 16).toFixed(1) + '" width="70" height="24" rx="7" fill="#0f1b33"/><text class="op-read" x="' + (tx + 29).toFixed(1) + '" y="' + (ty + 32.5).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" font-family="ui-monospace, monospace" fill="#cccf07">12,4 L/s</text></g>');
  // estación
  g.push(I.cyl(8, 2.5, 0, 0.07, 3.4, '#8e9bb3', '#c9d3e3'));
  g.push(I.box(7.6, 2.6, 1.2, 0.8, 0.45, 1.1, { top: '#f4f6fa', left: '#fff', right: '#cfd8e7' }));
  g.push('<path d="' + I.path([[8.3, 2.8, 2.3], [8.3, 2.8, 3.1]]) + '" stroke="#16264a" stroke-width="2"/>');
  const [ax, ay] = I.p(8.3, 2.8, 3.15);
  for (let i = 0; i < 3; i++) g.push('<circle class="op-sig" cx="' + ax.toFixed(1) + '" cy="' + ay.toFixed(1) + '" r="12" fill="none" stroke="#2f9e57" stroke-width="1.6" style="--sd:' + i * 0.6 + 's"/>');
  g.push('<g class="op-x"><circle cx="' + ax.toFixed(1) + '" cy="' + (ay - 18).toFixed(1) + '" r="10" fill="#a3322f"/><path d="M' + (ax - 4) + ' ' + (ay - 22) + 'l8 8m0 -8l-8 8" stroke="#fff" stroke-width="2"/></g>');
  const [lx, ly] = I.p(6, 5.2, 2.2);
  g.push('<g class="op-zero"><circle cx="' + (lx - 60).toFixed(1) + '" cy="' + (ly - 10).toFixed(1) + '" r="10" fill="#d9a21b"/><path d="M' + (lx - 60) + ' ' + (ly - 16) + 'v7m0 3v1" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></g>');
  // camioneta de terreno
  const wheel = (x: number) => '<polygon points="' + pts(I.ringY(x, 2.12, 0.24, 0.24)) + '" fill="#1a2238"/><polygon points="' + pts(I.ringY(x, 2.13, 0.24, 0.11)) + '" fill="#b3c0d6"/>';
  const van =
    I.shadow(0.1, 1.15, 0, 2.4, 1, 0.4) +
    I.box(0.2, 1.2, 0.22, 2.25, 0.9, 0.4, { ...faces(PAL.white), shadow: false }) +
    I.poly([[0.2, 2.1, 0.44], [2.45, 2.1, 0.44], [2.45, 2.1, 0.52], [0.2, 2.1, 0.52]], PAL.accent) +
    I.box(0.2, 1.2, 0.62, 1.2, 0.9, 0.08, { top: '#7c8fb3', left: '#eef2f8', right: '#c5d0e3', shadow: false }) +
    I.box(0.2, 1.2, 0.62, 0.08, 0.9, 0.22, { ...faces(PAL.white), shadow: false, flat: true }) +
    I.box(0.2, 2.02, 0.62, 1.2, 0.08, 0.22, { ...faces(PAL.white), shadow: false, flat: true }) +
    I.box(0.4, 1.35, 0.7, 0.55, 0.5, 0.3, { top: PAL.accent, left: PAL.accentL, right: PAL.accentR, shadow: false }) +
    I.box(1.45, 1.2, 0.62, 1.0, 0.9, 0.55, { ...faces(PAL.white), shadow: false }) +
    I.poly([[2.46, 1.3, 0.72], [2.46, 2.0, 0.72], [2.3, 2.0, 1.12], [2.3, 1.3, 1.12]], '#3f6fa3') +
    I.poly([[2.46, 1.3, 0.72], [2.46, 1.55, 0.72], [2.32, 1.55, 1.1], [2.32, 1.3, 1.1]], '#9fc3e6', 'opacity=".6"') +
    I.poly([[1.6, 2.11, 0.74], [2.2, 2.11, 0.74], [2.2, 2.11, 1.08], [1.6, 2.11, 1.08]], '#2d4a85') +
    I.poly([[2.46, 1.3, 0.3], [2.46, 1.5, 0.3], [2.46, 1.5, 0.4], [2.46, 1.3, 0.4]], '#fff7c2', 'class="led"') +
    I.poly([[2.46, 1.8, 0.3], [2.46, 2.0, 0.3], [2.46, 2.0, 0.4], [2.46, 1.8, 0.4]], '#fff7c2', 'class="led"') +
    wheel(0.65) + wheel(2.0) +
    I.box(1.85, 1.55, 1.17, 0.2, 0.2, 0.1, { top: PAL.accent, left: PAL.accentL, right: PAL.accentR, shadow: false, flat: true });
  g.push('<g class="op-van">' + van + '</g>');
  return g.join('');
}
