import { Iso } from '../lib/iso';

export const modes = [
  {
    id: 'celular',
    label: 'Red celular',
    lead: 'La opción más común. El módem del logger usa una tarjeta SIM y envía los datos por la red de telefonía móvil, como un teléfono.',
    when: 'Cuando el pozo tiene cobertura celular, aunque sea básica.',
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
  g.push(I.box(0, 0, -1, 16, 10, 1, { top: '#e3e9f3', left: '#c3cee2', right: '#9fb0cf' }));
  for (let i = 1; i < 16; i++) g.push('<path d="' + I.path([[i, 0, 0], [i, 10, 0]]) + '" stroke="rgba(32,53,98,.07)"/>');
  for (let j = 1; j < 10; j++) g.push('<path d="' + I.path([[0, j, 0], [16, j, 0]]) + '" stroke="rgba(32,53,98,.07)"/>');
  // Ruta local (cableado por el suelo)
  g.push('<path class="tx-line tx-line--local" d="' + I.path([[2.4, 7.4, 0.02], [9, 7.4, 0.02], [9, 8, 0.02]]) + I.path([[10.6, 7.6, 0.02], [14, 7.6, 0.02], [14, 5.4, 0.02]]).replace('M', 'M') + '" fill="none" stroke-width="2.5" stroke-dasharray="5 4"/>');
  // Estación
  g.push(I.cyl(2, 7, 0, 0.08, 3.6, '#8e9bb3', '#c9d3e3'));
  g.push(I.box(1.6, 7.1, 1.2, 0.8, 0.45, 1.1, { top: '#f4f6fa', left: '#ffffff', right: '#cfd8e7' }));
  g.push('<path d="' + I.path([[2.3, 7.3, 2.3], [2.3, 7.3, 3.2]]) + '" stroke="#16264a" stroke-width="2"/>');
  g.push('<g class="tx-dish">' + I.ellipse(1.4, 7.4, 2.6, 0.32, '#d5deee', 'stroke="#16264a"') + '</g>');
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
  g.push('<g class="tx-node tx-node--satelite"><g class="tx-sat"><rect x="' + (sx - 8).toFixed(1) + '" y="' + (sy - 8).toFixed(1) + '" width="16" height="16" rx="2" fill="#203562"/><rect x="' + (sx - 40).toFixed(1) + '" y="' + (sy - 5).toFixed(1) + '" width="28" height="10" fill="#cccf07" transform="skewY(-12)" transform-origin="' + sx.toFixed(1) + ' ' + sy.toFixed(1) + '"/><rect x="' + (sx + 12).toFixed(1) + '" y="' + (sy - 5).toFixed(1) + '" width="28" height="10" fill="#cccf07" transform="skewY(-12)" transform-origin="' + sx.toFixed(1) + ' ' + sy.toFixed(1) + '"/></g></g>');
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
