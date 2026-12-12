import { Iso, pts } from '../lib/iso';
import { PAL, faces } from '../lib/material';

export const modes = [
  {
    id: 'celular',
    label: 'Red celular',
    lead: 'La opción más común. El módem del logger usa una tarjeta SIM y envía los datos por la red de telefonía móvil, como un teléfono.',
    when: 'Cuando el punto de captación tiene cobertura celular, aunque sea básica.',
    pros: ['Instalación rápida, sin obras', 'Bajo consumo de energía', 'Costo de operación conocido'],
    note: 'Si la señal cae, el logger guarda los datos y los reenvía cuando vuelve.',
  },
  {
    id: 'local',
    label: 'Red local',
    lead: 'El logger se conecta a la infraestructura de red de la propia planta (cable, fibra o radio) y desde ahí sale a internet.',
    when: 'En plantas e industrias con red propia, o donde la política de la empresa exige no usar redes públicas.',
    pros: ['Usa la red que la empresa ya tiene', 'Sin dependencia de la cobertura celular', 'Integración con sistemas internos'],
    note: 'Requiere coordinar con el área de TI del cliente los permisos de salida.',
  },
  {
    id: 'satelite',
    label: 'Satélite de órbita baja',
    lead: 'Una antena pequeña conecta con satélites que orbitan a pocos cientos de kilómetros. Al estar cerca, la respuesta es rápida, casi como una red terrestre.',
    when: 'En zonas remotas sin cobertura celular: cordillera, faenas aisladas o campos extensos.',
    pros: ['Cobertura donde no llega nada más', 'Baja latencia frente a satélites tradicionales', 'Independiente de la infraestructura local'],
    note: 'Necesita cielo despejado y algo más de energía, que se dimensiona en el panel solar.',
  },
] as const;

export function txScene() {
  const I = new Iso(22, 250, 262);
  const g: string[] = [];
  g.push('<polygon points="' + pts([I.p(0.5, 0.5, -1.4), I.p(16.8, 0.3, -1.4), I.p(16.8, 10.9, -1.4), I.p(0.5, 10.9, -1.4)]) + '" fill="#16264a" opacity=".28" filter="url(#m-softer)"/>');
  g.push(I.box(0, 0, -1, 16, 10, 1, { top: '#e8edf5', left: '#b3c0d6', right: '#8e9bb3' }));
  for (let i = 1; i < 16; i++) g.push('<path d="' + I.path([[i, 0, 0], [i, 10, 0]]) + '" stroke="rgba(32,53,98,.07)"/>');
  for (let j = 1; j < 10; j++) g.push('<path d="' + I.path([[0, j, 0], [16, j, 0]]) + '" stroke="rgba(32,53,98,.07)"/>');
  // Ruta local (cableado por el suelo)
  g.push('<path class="tx-line tx-line--local" d="' + I.path([[2.4, 7.4, 0.02], [9, 7.4, 0.02], [9, 8, 0.02]]) + I.path([[10.6, 7.6, 0.02], [14, 7.6, 0.02], [14, 5.4, 0.02]]).replace('M', 'M') + '" fill="none" stroke-width="2.5" stroke-dasharray="5 4"/>');
  // Estación
  g.push(I.cyl(2, 7, 0, 0.1, 3.7, '#5d6f93', '#8e9bb3'));
  g.push(I.box(1.5, 7.05, 1.2, 1, 0.55, 1.25, { ...faces(PAL.white), stroke: PAL.navy, sw: 0.9 }));
  g.push(I.poly([[1.62, 7.61, 1.4], [2.38, 7.61, 1.4], [2.38, 7.61, 2.25], [1.62, 7.61, 2.25]], 'none', 'stroke="' + PAL.navy + '" stroke-opacity=".35" stroke-width=".8"'));
  const [lx, ly] = I.p(2.25, 7.61, 2.2);
  g.push('<circle class="led" cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="2.6" fill="' + PAL.ok + '"/>');
  g.push(I.poly([[1.3, 6.5, 3.95], [2.7, 6.5, 3.95], [2.7, 7.5, 3.45], [1.3, 7.5, 3.45]], '#203562', 'stroke="#8e9bb3" stroke-width="1"'));
  g.push('<path d="' + I.path([[1.77, 6.5, 3.95], [1.77, 7.5, 3.45]]) + I.path([[2.23, 6.5, 3.95], [2.23, 7.5, 3.45]]) + I.path([[1.3, 7, 3.7], [2.7, 7, 3.7]]) + '" stroke="#3f6fa3" stroke-width=".8"/>');
  g.push('<path d="' + I.path([[2.3, 7.3, 2.45], [2.3, 7.3, 3.3]]) + '" stroke="#16264a" stroke-width="2"/>');
  g.push('<g class="tx-dish">' + I.ellipse(1.2, 7.4, 2.7, 0.32, '#eef2f8', 'stroke="#16264a"') + '</g>');
  // Torre celular
  const t = [8, 2.5];
  g.push('<g class="tx-node tx-node--celular"><path d="' + I.path([[t[0] - 0.5, t[1] - 0.5, 0], [t[0], t[1], 7], [t[0] + 0.5, t[1] + 0.5, 0]]) + I.path([[t[0] - 0.3, t[1] - 0.3, 2.6], [t[0] + 0.3, t[1] + 0.3, 2.6]]) + I.path([[t[0] - 0.15, t[1] - 0.15, 5], [t[0] + 0.15, t[1] + 0.15, 5]]) + '" stroke="#203562" stroke-width="2" fill="none"/>' + I.box(t[0] - 0.1, t[1] - 0.1, 6.6, 0.2, 0.2, 0.6, { top: '#cccf07', left: '#a8ab05', right: '#8c8f04' }) + '</g>');
  // Planta con red local
  g.push('<g class="tx-node tx-node--local">' + I.box(8.6, 7.8, 0, 2.2, 1.6, 1.6, { top: '#f4f6fa', left: '#d5deee', right: '#b3c0d6' }) + I.box(9.2, 8.2, 1.6, 0.8, 0.6, 0.3, { top: '#cccf07', left: '#a8ab05', right: '#8c8f04' }) + '</g>');
  // Ikolu (centro de datos)
  let dc = '';
  for (let k = 0; k < 3; k++) dc += I.box(13.4, 3.4, k * 1.05, 2, 2, 0.9, { top: '#2d4a85', left: '#203562', right: '#16264a' });
  g.push('<g class="tx-ikolu">' + dc + '</g>');
  const [ix, iy] = I.p(14.4, 4.4, 3.4);
  g.push('<text x="' + ix.toFixed(1) + '" y="' + (iy - 18).toFixed(1) + '" text-anchor="middle" font-size="14" font-weight="900" fill="#16264a" font-family="Lato, sans-serif">Ikolu</text>');
  // Satélite y órbita
  const [sx, sy] = I.p(6, 0, 12.5);
  g.push('<ellipse cx="' + sx.toFixed(1) + '" cy="' + (sy + 8).toFixed(1) + '" rx="210" ry="34" fill="none" stroke="rgba(32,53,98,.14)" stroke-dasharray="3 5"/>');
  const SX = 6, SY = 0, SZ = 12.5;
  let sat = I.box(SX - 0.35, SY - 0.35, SZ - 0.3, 0.7, 0.7, 0.6, { top: '#3d5c99', left: '#203562', right: '#16264a' });
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? SX - 2.75 : SX + 0.6;
    sat += '<path d="' + I.path([[side < 0 ? x0 + 2.15 : x0, SY, SZ], [side < 0 ? SX - 0.35 : SX + 0.35, SY, SZ]]) + '" stroke="#8e9bb3" stroke-width="1.6"/>';
    sat += I.poly([[x0, SY - 0.6, SZ + 0.08], [x0 + 2.15, SY - 0.6, SZ + 0.08], [x0 + 2.15, SY + 0.6, SZ - 0.08], [x0, SY + 0.6, SZ - 0.08]], '#2d4a85', 'stroke="#cccf07" stroke-width="1"');
    let cells = '';
    for (let k = 1; k < 5; k++) cells += I.path([[x0 + k * 0.43, SY - 0.6, SZ + 0.08], [x0 + k * 0.43, SY + 0.6, SZ - 0.08]]);
    sat += '<path d="' + cells + I.path([[x0, SY, SZ], [x0 + 2.15, SY, SZ]]) + '" stroke="#6f8fc7" stroke-width=".7"/>';
  }
  const [dx, dy] = I.p(SX, SY, SZ - 0.3);
  sat += '<path d="M' + dx.toFixed(1) + ' ' + dy.toFixed(1) + 'l0 7" stroke="#cccf07" stroke-width="1.6"/>';
  g.push('<g class="tx-node tx-node--satelite"><g class="tx-sat">' + sat + '</g></g>');
  // Rutas de datos
  const [a1, a2] = I.p(2.3, 7.3, 3.3);
  const [d1, d2] = I.p(1.4, 7.4, 2.8);
  const [t1, t2] = I.p(t[0], t[1], 7.2);
  const [g1, g2] = I.p(2.4, 7.4, 0.1);
  const [k1, k2] = I.p(14.4, 4.4, 3.3);
  const routes: Record<string, string> = {
    celular: 'M' + a1 + ' ' + a2 + ' Q ' + (a1 + 60) + ' ' + (t2 - 30) + ' ' + t1 + ' ' + t2 + ' Q ' + (t1 + 80) + ' ' + (t2 - 20) + ' ' + k1 + ' ' + k2,
    local: I.path([[2.4, 7.4, 0.05], [9, 7.4, 0.05], [9, 8, 0.05], [9.7, 8.6, 1.9], [10.6, 7.6, 0.05], [14, 7.6, 0.05], [14, 5.4, 0.05], [14.4, 4.4, 3.3]]),
    satelite: 'M' + d1 + ' ' + d2 + ' L ' + sx + ' ' + (sy + 8) + ' L ' + k1 + ' ' + k2,
  };
  for (const [id, d] of Object.entries(routes)) {
    g.push('<g class="tx-route" data-route="' + id + '"><path id="tx-' + id + '" d="' + d + '" fill="none" stroke="#cccf07" stroke-width="2" stroke-dasharray="4 5" class="tx-path"/>');
    for (let i = 0; i < 4; i++) g.push('<circle r="4.5" fill="#203562" stroke="#cccf07" stroke-width="2"><animateMotion dur="2.8s" begin="-' + (i * 0.7) + 's" repeatCount="indefinite"><mpath href="#tx-' + id + '"/></animateMotion></circle>');
    g.push('</g>');
  }
  return g.join('');
}
