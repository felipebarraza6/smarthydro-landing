import { Iso, pts, qrCells } from '../lib/iso';
import { PAL, faces } from '../lib/material';

/** Una mini escena isométrica por requisito de la norma DGA (viewBox 0 0 200 150). */
const base = (I: Iso) => I.box(0, 0, -0.5, 6, 6, 0.5, { top: '#2a4372', left: '#1d3157', right: '#16264a' });
const mk = () => { const I = new Iso(15, 100, 40); I.grain = false; return I; };

export const normaScenes: Record<string, () => string> = {
  caudal: () => { const I = mk(); return base(I) + I.tubeX(0.2, 5.8, 3, 0.9, 0.35, '#b3c0d6', '#e1e7f1') + I.tubeX(2.2, 3.8, 3, 0.9, 0.7, PAL.navy, '#3d5c99') + I.box(2.5, 2.6, 1.6, 1, 0.8, 0.8, faces(PAL.white)) + I.poly([[2.65, 3.41, 1.85], [3.35, 3.41, 1.85], [3.35, 3.41, 2.2], [2.65, 3.41, 2.2]], PAL.accent, 'class="glow"'); },
  nivel: () => { const I = mk(); let g = base(I) + I.box(1.5, 1.5, 0, 3, 3, 0.4, { top: '#9fb0cf', left: '#5d6f93', right: '#4a5a7a' });
    g += I.cyl(3, 3, 0.4, 1, 2.6, 'url(#m-cyl)', '#1d3157') + I.cyl(3, 3, 0.4, 0.98, 1.5, '#3fa7d6', '#6fd0f4');
    g += '<path d="' + I.path([[3.3, 3, 3], [3.3, 3, 0.9]]) + '" stroke="' + PAL.deep + '" stroke-width="1.4"/>' + I.cyl(3.3, 3, 0.6, 0.15, 0.4, PAL.accent, '#f4f7a0'); return g; },
  codigo: () => { const I = mk(); let g = base(I) + I.cyl(3.8, 3.8, 0, 0.1, 3.6, '#5d6f93', '#8e9bb3') + I.box(2.2, 3.4, 0.9, 1.8, 0.8, 2.2, { ...faces(PAL.white), stroke: PAL.navy, sw: 0.7 });
    const q = qrCells(9, 5); const c = 0.13;
    q.forEach((row, i) => row.forEach((on, j) => { if (on) g += I.poly([[2.45 + j * c, 4.21, 2.8 - i * c], [2.45 + (j + 1) * c, 4.21, 2.8 - i * c], [2.45 + (j + 1) * c, 4.21, 2.8 - (i + 1) * c], [2.45 + j * c, 4.21, 2.8 - (i + 1) * c]], PAL.deep); }));
    return g; },
  envio: () => { const I = mk(); let g = base(I);
    for (let k = 0; k < 3; k++) g += I.box(0.6, 0.8, k * 0.7, 2, 2, 0.6, { top: '#3d5c99', left: '#203562', right: '#16264a', shadow: k === 0 }) + I.poly([[0.8, 2.81, k * 0.7 + 0.25], [2.2, 2.81, k * 0.7 + 0.25], [2.2, 2.81, k * 0.7 + 0.35], [0.8, 2.81, k * 0.7 + 0.35]], PAL.accent);
    for (let k = 0; k < 3; k++) g += I.box(3.6 + k * 0.06, 3.2 - k * 0.05, k * 0.14, 1.8, 2.2, 0.1, { ...faces(PAL.white), shadow: k === 0 });
    const a = I.p(1.6, 1.8, 2.3), b = I.p(4.5, 4.3, 0.6);
    g += '<path id="nm-env" d="M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ' Q' + ((a[0] + b[0]) / 2 + 20).toFixed(1) + ' ' + (Math.min(a[1], b[1]) - 30).toFixed(1) + ' ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1) + '" fill="none" stroke="' + PAL.accent + '" stroke-width="1.6" stroke-dasharray="3 4"/>';
    g += '<circle r="3.5" fill="' + PAL.accent + '" class="glow"><animateMotion dur="2.4s" repeatCount="indefinite"><mpath href="#nm-env"/></animateMotion></circle>'; return g; },
  respaldo: () => { const I = mk(); let g = base(I);
    for (let k = 0; k < 3; k++) g += I.cyl(2, 3.6, k * 0.65, 1.2, 0.5, '#8e9bb3', k === 2 ? '#e1e7f1' : '#c9d3e3');
    g += I.box(3.6, 1, 0, 1.6, 1.2, 1.5, { ...faces(PAL.white), stroke: PAL.navy, sw: 0.6 });
    const a = I.p(4.4, 1.6, 1.9), b = I.p(2, 3.6, 2.2);
    g += '<path d="M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ' L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1) + '" stroke="' + PAL.accent + '" stroke-width="1.6" stroke-dasharray="3 4"/>'; return g; },
  sla: () => { const I = mk(); let g = base(I) + I.box(0.8, 1.2, 0, 3, 2.2, 0.35, { top: '#ffffff', left: '#eef2f8', right: '#c5d0e3' });
    g += I.poly([[1.1, 1.5, 0.36], [3.4, 1.5, 0.36], [3.4, 1.9, 0.36], [1.1, 1.9, 0.36]], PAL.navy) + I.poly([[1.1, 2.3, 0.36], [2.8, 2.3, 0.36], [2.8, 2.55, 0.36], [1.1, 2.55, 0.36]], '#b3c0d6') + I.poly([[1.1, 2.8, 0.36], [3.1, 2.8, 0.36], [3.1, 3.05, 0.36], [1.1, 3.05, 0.36]], '#b3c0d6');
    g += I.cyl(4.6, 4.2, 0, 0.9, 0.5, PAL.accentL, PAL.accent);
    const [cx, cy] = I.p(4.6, 4.2, 0.5);
    g += '<path d="M' + cx.toFixed(1) + ' ' + cy.toFixed(1) + 'l0 -6M' + cx.toFixed(1) + ' ' + cy.toFixed(1) + 'l7 2" stroke="' + PAL.deep + '" stroke-width="1.8" stroke-linecap="round"/>'; return g; },
};
export { pts };
