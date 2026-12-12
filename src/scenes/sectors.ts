import { Iso } from '../lib/iso';
export const sectors = [
  { id: 'sanitarias', label: 'Sanitarias', d: 'Captaciones de agua potable con control continuo de extracción y nivel.' },
  { id: 'industrial', label: 'Industrial', d: 'Plantas que necesitan caudal confiable y reporte sin intervención.' },
  { id: 'agricola', label: 'Agrícola', d: 'Riego tecnificado y puntos de captación repartidos en campos extensos.' },
  { id: 'energia', label: 'Energía', d: 'Centrales y proyectos con exigencias de monitoreo ambiental.' },
  { id: 'pesqueras', label: 'Pesqueras', d: 'Pisciculturas con captaciones de agua de uso continuo.' },
  { id: 'constructoras', label: 'Constructoras e inmobiliarias', d: 'Obras y proyectos con derechos de agua que reportar.' },
] as const;

export function sectorsScene() {
  const I = new Iso(16, 215, 70);
  const cells = [[0, 0], [7, 0], [14, 0], [0, 7], [7, 7], [14, 7]];
  const obj: Record<string, (x: number, y: number) => string> = {
    sanitarias: (x, y) => I.cyl(x + 3, y + 3, 0.6, 0.12, 2.2, '#8e9bb3', '#c9d3e3') + I.cyl(x + 3, y + 3, 2.8, 1.4, 1.4, '#3fa7d6', '#9be0ff'),
    industrial: (x, y) => I.box(x + 1, y + 2, 0.6, 3.6, 2.6, 1.8, { top: '#e1e7f1', left: '#b3c0d6', right: '#8e9bb3' }) + I.cyl(x + 4, y + 1.6, 0.6, 0.35, 3.4, '#5d6f93', '#9fb0cf'),
    agricola: (x, y) => [0, 1, 2, 3].map((k) => I.box(x + 0.8 + k * 1.2, y + 0.8, 0.6, 0.7, 4.4, 0.3, { top: '#7fbf6a', left: '#5d9450', right: '#4c7d42' })).join('') + '<path d="' + I.path([[x + 0.6, y + 3, 1.8], [x + 5.4, y + 3, 1.8]]) + '" stroke="#5d6f93" stroke-width="2"/>',
    energia: (x, y) => I.cyl(x + 3, y + 3, 0.6, 0.1, 4, '#e1e7f1', '#fff') + '<g class="blade" style="transform-origin:' + I.p(x + 3, y + 3, 4.6).join('px ') + 'px"><path d="M' + I.p(x + 3, y + 3, 4.6).join(' ') + 'l0 -26 M' + I.p(x + 3, y + 3, 4.6).join(' ') + 'l22 13 M' + I.p(x + 3, y + 3, 4.6).join(' ') + 'l-22 13" stroke="#203562" stroke-width="2.5" stroke-linecap="round"/></g>',
    pesqueras: (x, y) => I.ellipse(x + 2, y + 3, 0.62, 1.4, '#3fa7d6', 'stroke="#9fb0cf" stroke-width="2"') + I.ellipse(x + 4.4, y + 3, 0.62, 1, '#3fa7d6', 'stroke="#9fb0cf" stroke-width="2"'),
    constructoras: (x, y) => I.box(x + 1, y + 2.4, 0.6, 2.4, 2.4, 3, { top: '#e1e7f1', left: '#c9d3e3', right: '#9fb0cf' }) + '<path d="' + I.path([[x + 4.8, y + 1, 0.6], [x + 4.8, y + 1, 5.2], [x + 0.5, y + 1, 5.2]]) + '" stroke="#cccf07" stroke-width="2.5" fill="none"/>',
  };
  let out = '';
  let labels = '';
  let links = '';
  const hub = I.p(10, 6.5, 9);
  const order = sectors.map((s, i) => i).sort((a, b) => cells[a][0] + cells[a][1] - cells[b][0] - cells[b][1]);
  order.forEach((i) => {
    const s = sectors[i];
    const [x, y] = cells[i];
    const [lx, ly] = I.p(x + 6, y + 6, 0);
    out += '<g class="sec" role="img" tabindex="0" data-sec="' + s.id + '" aria-label="' + s.label + '">' +
      I.box(x, y, 0, 6, 6, 0.6, { top: '#dfe8e2', left: '#b7c7bd', right: '#9cb0a4' }) + obj[s.id](x, y) +
      '</g>';
    labels += '<g class="sec-label"><rect x="' + (lx - 46).toFixed(1) + '" y="' + (ly + 8).toFixed(1) + '" width="92" height="20" rx="10" fill="#fff" stroke="rgba(32,53,98,.15)"/><text x="' + lx.toFixed(1) + '" y="' + (ly + 22).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#16264a" font-family="Lato, sans-serif">' + s.label.split(' ')[0] + '</text></g>';
  });
  sectors.forEach((s, i) => {
    const [x, y] = cells[i];
    const c = I.p(x + 3, y + 3, 0.6);
    links += '<path class="sec-link" d="M' + c[0].toFixed(1) + ' ' + c[1].toFixed(1) + ' L' + hub[0].toFixed(1) + ' ' + hub[1].toFixed(1) + '" stroke="#203562" stroke-opacity=".35" stroke-width="1.2" stroke-dasharray="2 5" fill="none"/>';
  });
  out = links + out;
  out += '<g class="sec-hub"><polygon points="' + [[hub[0], hub[1] - 18], [hub[0] + 30, hub[1] - 2], [hub[0], hub[1] + 14], [hub[0] - 30, hub[1] - 2]].map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ') + '" fill="#16264a"/><text x="' + hub[0].toFixed(1) + '" y="' + (hub[1] + 2).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="900" fill="#fff" font-family="Lato, sans-serif">Ikolu</text></g>';
  return out + labels;
}
