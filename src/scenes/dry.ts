import { Iso, rng } from '../lib/iso';
export function dryScene() {
  const I = new Iso(26, 230, 120);
  const r = rng(9);
  let g = I.box(0, 0, -3, 8, 6, 1.4, { top: '#9a8a76', left: '#5b4d45', right: '#463b36' }) + I.box(0, 0, -1.6, 8, 6, 1.3, { top: '#a89478', left: '#8a6a52', right: '#745743' }) + I.box(0, 0, -0.3, 8, 6, 0.3, { top: '#c7b08c', left: '#a08460', right: '#8a7152' });
  for (let i = 0; i < 40; i++) { const [a, b] = I.p(0.3 + r() * 7.4, 0.3 + r() * 5.4, 0); g += '<path d="M' + (a - 3).toFixed(1) + ' ' + b.toFixed(1) + 'l3 1.5 3 -1" stroke="#9c855f" stroke-width="1" fill="none"/>'; }
  g += I.cyl(4, 3, 0, 0.9, 0.3, '#7c8fb3', '#c3cee2') + I.ellipse(4, 3, 0.3, 0.68, '#2b2420') + I.ellipse(4, 3, 0.3, 0.4, '#1a1512');
  for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; const [a, b] = I.p(4 + Math.cos(t) * 0.8, 3 + Math.sin(t) * 0.8, 0.3); g += '<circle cx="' + a.toFixed(1) + '" cy="' + b.toFixed(1) + '" r="2" fill="#5d6f93"/>'; }
  g += I.cyl(6.6, 1.2, 0, 0.06, 3, '#8e9bb3', '#c9d3e3') + I.box(6.25, 1.3, 1, 0.7, 0.4, 0.9, { top: '#f4f6fa', left: '#fff', right: '#cfd8e7' }) + I.ellipse(6.75, 1.7, 1.7, 0.05, '#cccf07', 'class="dry-led"');
  return g;
}
