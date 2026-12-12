import { Iso, pts, qrCells, type P } from '../lib/iso';

export type Part = { id: string; name: string; body: string; props: [string, string][] };
type Built = { svg: string; parts: Part[]; viewBox: string };
type V3 = [number, number, number];
const f = (n: number) => n.toFixed(1);

/** En la vista girada, solo el logger refleja sus etiquetas; en el resto quedan hacia el centro. */
let labelFlip = true;

/** Pieza desarmable: grupo con desplazamiento de explosión y etiqueta con número que aparece al desarmar. */
function part(I: Iso, i: number, id: string, name: string, ex: V3, inner: string, anchor: V3, side: 1 | -1, off: [number, number] = [26, -18]) {
  const [dx, dy] = I.v(...ex);
  const [ax, ay] = I.p(...anchor);
  const sd = side * (I.fx < 0 && labelFlip ? -1 : 1);
  const lx = ax + sd * Math.abs(off[0]), ly = ay + off[1];
  const fs = 10.5, w = name.length * fs * 0.56 + 30, h = 20;
  const rx = sd > 0 ? lx : lx - w;
  const label =
    '<g class="pl" aria-hidden="true"><path d="M' + f(ax) + ' ' + f(ay) + 'L' + f(lx) + ' ' + f(ly) + '" stroke="#16264a" stroke-width="1" fill="none"/>' +
    '<circle cx="' + f(ax) + '" cy="' + f(ay) + '" r="3" fill="#cccf07" stroke="#16264a" stroke-width="1.2"/>' +
    '<g class="pl__pill"><rect x="' + f(rx) + '" y="' + f(ly - h / 2) + '" width="' + f(w) + '" height="' + h + '" rx="10" fill="#fff" stroke="rgba(22,38,74,.18)"/>' +
    '<circle cx="' + f(rx + 10) + '" cy="' + f(ly) + '" r="7" fill="#16264a"/><text x="' + f(rx + 10) + '" y="' + f(ly + 3.4) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#fff" font-family="Lato, sans-serif">' + (i + 1) + '</text>' +
    '<text class="pl__t" x="' + f(rx + 22) + '" y="' + f(ly + 3.6) + '" font-size="' + fs + '" font-weight="700" fill="#16264a" font-family="Lato, sans-serif">' + name + '</text></g></g>';
  return '<g class="part" data-part="' + id + '" tabindex="0" role="button" aria-label="' + (i + 1) + '. ' + name + '" style="--ex:' + f(dx) + 'px;--ey:' + f(dy) + 'px;--i:' + i + '"><g class="part__body">' + inner + '</g>' + label + '</g>';
}

const shadow = (I: Iso, x: number, y: number, z: number, r: number) => I.ellipse(x, y, z, r, '#16264a', 'opacity=".16" filter="url(#e-blur)"');
const rect = (I: Iso, plane: 'y' | 'x', c: number, a0: number, a1: number, z0: number, z1: number, fill: string, extra = '') =>
  plane === 'y' ? I.poly([[a0, c, z0], [a1, c, z0], [a1, c, z1], [a0, c, z1]], fill, extra) : I.poly([[c, a0, z0], [c, a1, z0], [c, a1, z1], [c, a0, z1]], fill, extra);

export function loggerScene(flip = false): Built {
  const I = new Iso(36, 265, 225, false);
  I.grain = false;
  if (flip) { I.fx = -1; I.ox = 540 - I.ox; }
  labelFlip = true;
  const B = (x: number, y: number, z: number, w: number, d: number, h: number, t: string, l: string, r: string, extra = '') =>
    I.box(x, y, z, w, d, h, { top: t, left: l, right: r, stroke: 'rgba(255,255,255,.55)', sw: 0.6 }) + extra;
  // Gabinete abierto
  let body = B(0, 0, 0, 3, 1.1, 4, '#f7f9fc', '#e9eef5', 'url(#e-side)');
  body += rect(I, 'y', 1.1, 0.14, 2.86, 0.14, 3.86, 'url(#e-int)');
  for (const z of [0.3, 3.5]) body += B(-0.25, 0.3, z, 0.25, 0.5, 0.25, '#dfe6f0', '#c3cee2', '#9fb0cf') + B(3, 0.3, z, 0.25, 0.5, 0.25, '#dfe6f0', '#c3cee2', '#9fb0cf');
  for (const x of [0.7, 1.5, 2.3]) body += I.cyl(x, 0.6, -0.3, 0.13, 0.3, '#5d6f93', '#9fb0cf');
  const plate = B(0.25, 0.32, 0.25, 2.5, 0.07, 3.5, '#eef2f8', '#d5dde9', '#b3c0d6');
  // Tarjeta con pistas y componentes
  let board = B(0.42, 0.4, 1.7, 2.16, 0.08, 2.0, '#2d4a85', 'url(#e-pcb)', '#16264a');
  for (let k = 0; k < 5; k++) board += '<path d="' + I.path([[0.6, 0.48, 1.95 + k * 0.32], [1.0 + (k % 3) * 0.3, 0.48, 1.95 + k * 0.32], [1.15 + (k % 3) * 0.3, 0.48, 2.1 + k * 0.32]]) + '" stroke="#cccf07" stroke-width=".8" fill="none" opacity=".65"/>';
  for (let k = 0; k < 7; k++) board += B(0.55 + k * 0.27, 0.48, 1.76, 0.2, 0.12, 0.18, '#4fbf7a', '#2f9e57', '#237a43');
  board += B(2.05, 0.48, 3.15, 0.35, 0.1, 0.35, '#c9d3e3', '#9fb0cf', '#7c8fb3');
  let chip = B(1.0, 0.5, 2.35, 0.95, 0.12, 0.78, '#4a5161', '#262a33', '#1a1d24');
  for (let k = 0; k < 7; k++) chip += B(1.05 + k * 0.13, 0.52, 3.13, 0.05, 0.1, 0.1, '#f2f3b0', '#cccf07', '#a8ab05') + B(1.05 + k * 0.13, 0.52, 2.25, 0.05, 0.1, 0.1, '#f2f3b0', '#cccf07', '#a8ab05');
  chip += I.ellipse(1.15, 0.62, 3.05, 0.04, '#7CFF9B', 'class="chip-led"');
  chip += rect(I, 'y', 0.621, 1.25, 1.75, 2.55, 2.9, 'rgba(255,255,255,.12)');
  const batt = B(0.45, 0.45, 0.35, 1.25, 0.55, 1.05, '#5d6f93', '#3d4f73', '#2c3a57', rect(I, 'y', 1.0, 0.45, 1.7, 0.6, 0.8, '#cccf07'));
  const modem = B(1.9, 0.45, 0.35, 0.85, 0.42, 1.05, '#f7f9fc', '#e1e7f1', '#b3c0d6', rect(I, 'y', 0.87, 2.05, 2.5, 0.6, 0.72, '#16264a')) +
    I.cyl(2.5, 0.66, 1.4, 0.05, 1.5, '#16264a', '#3d4f73') + I.cyl(2.5, 0.66, 1.4, 0.09, 0.15, '#8e9bb3', '#c9d3e3');
  // Puerta con empaquetadura, bisagras, etiqueta QR y luz de estado
  let door = B(0, 1.1, 0, 3, 0.1, 4, '#f7f9fc', '#ffffff', '#dbe3ef');
  door += rect(I, 'y', 1.201, 0.12, 2.88, 0.12, 3.88, 'none', 'stroke="#d5dde9" stroke-width="1.2"');
  for (const z of [0.5, 3.2]) door += I.cyl(-0.04, 1.15, z, 0.07, 0.35, '#8e9bb3', '#c9d3e3');
  door += rect(I, 'y', 1.202, 0.3, 1.45, 0.35, 1.75, '#ffffff', 'stroke="#16264a" stroke-width=".8"');
  door += rect(I, 'y', 1.203, 0.3, 1.45, 1.6, 1.75, '#16264a');
  const q = qrCells(13, 5), c = 0.078;
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) if (q[i][j]) door += rect(I, 'y', 1.204, 0.37 + j * c, 0.37 + (j + 1) * c, 0.45 + (12 - i) * c, 0.45 + (13 - i) * c, '#16264a');
  door += rect(I, 'y', 1.202, 1.7, 2.7, 2.9, 3.5, '#16264a') + rect(I, 'y', 1.203, 1.82, 2.58, 3.15, 3.3, '#cccf07', 'opacity=".9"');
  door += I.ellipse(2.55, 1.2, 2.5, 0.06, '#7CFF9B', 'class="led"');
  const svg =
    shadow(I, 1.5, 0.6, -0.35, 2.6) +
    part(I, 0, 'gabinete', 'Gabinete IP67', [0, 0, 0], body, [3, 0.3, 3.7], 1, [30, -34]) +
    part(I, 1, 'placa', 'Placa de montaje', [0, 1.2, 0], plate, [2.75, 0.39, 3.3], 1, [44, -4]) +
    part(I, 2, 'tarjeta', 'Tarjeta electrónica', [0, 2.4, 0.2], board, [2.58, 0.48, 2.6], 1, [58, 22]) +
    part(I, 3, 'bateria', 'Batería de respaldo', [-0.3, 2.6, -1.7], batt, [1.7, 1.0, 0.5], 1, [20, 56]) +
    part(I, 4, 'modem', 'Módem', [1.3, 2.4, -0.9], modem, [2.75, 0.87, 0.7], 1, [64, -14]) +
    part(I, 5, 'chip', 'Chip datalogger', [0, 3.8, 1.0], chip, [1.0, 0.62, 3.0], -1, [30, -36]) +
    part(I, 6, 'puerta', 'Puerta con QR DGA', [-0.5, 5.2, 0], door, [1.45, 1.2, 0.6], 1, [30, 46]);
  const parts: Part[] = [
    { id: 'gabinete', name: 'Gabinete IP67', body: 'Caja sellada contra polvo y agua, con prensaestopas para los cables del caudalímetro y del sensor de nivel.', props: [['Protección', 'IP67'], ['Montaje', 'Poste o muro'], ['Entradas', 'Prensaestopas selladas']] },
    { id: 'placa', name: 'Placa de montaje', body: 'Soporte interior donde se fijan la electrónica, la batería y el módem, ordenados para mantención en terreno.', props: [['Material', 'Metálica'], ['Uso', 'Orden y mantención rápida']] },
    { id: 'tarjeta', name: 'Tarjeta electrónica', body: 'Recibe las señales del caudalímetro y del sensor de nivel por sus borneras y las entrega al datalogger.', props: [['Entradas', 'Pulsos, 4-20 mA, digitales'], ['Función', 'Acondicionar las señales']] },
    { id: 'bateria', name: 'Batería de respaldo', body: 'Mantiene la estación funcionando de noche o ante cortes de energía, cargada por el panel solar.', props: [['Carga', 'Panel solar'], ['Uso', 'Autonomía ante cortes']] },
    { id: 'modem', name: 'Módem de comunicaciones', body: 'Transmite los datos por red celular, red local o satélite, según lo que tenga disponible el punto.', props: [['Redes', 'Celular, local o satelital'], ['Antena', 'Externa']] },
    { id: 'chip', name: 'Chip datalogger', body: 'El cerebro de la estación: registra cada medición con fecha y hora, la respalda en memoria y prepara el envío.', props: [['Registro', 'Fecha, hora y valor'], ['Respaldo', 'Memoria local si falla la red'], ['Salida', 'Hacia Ikolu y la DGA']] },
    { id: 'puerta', name: 'Puerta con etiqueta QR', body: 'La etiqueta identifica la obra con su código DGA; al escanear el QR se reconoce el punto en terreno. La luz indica el estado de transmisión.', props: [['Etiqueta', 'Código de obra DGA y QR'], ['Indicador', 'Luz de estado']] },
  ];
  return { svg, parts, viewBox: '0 0 540 480' };
}

export function meterScene(flip = false): Built {
  const I = new Iso(38, 215, 225, false);
  I.grain = false;
  if (flip) { I.fx = -1; I.ox = 440 - I.ox; }
  labelFlip = true;
  const bolts = (x: number, r: number) => I.ringX(x, 0, 0, r, 8).map(([a, b]: P) => '<circle cx="' + f(a) + '" cy="' + f(b) + '" r="3" fill="#3d4f73"/>').join('');
  const flangeIn = I.tubeX(-3.4, -2.6, 0, 0, 0.5, 'url(#e-pipe)', '#c9d3e3') + I.tubeX(-2.6, -2.25, 0, 0, 0.95, 'url(#e-flange)', '#b3c0d6') + bolts(-2.25, 0.78);
  const tube = I.tubeX(-2.25, 2.25, 0, 0, 0.7, 'url(#e-body)', '#2d4a85') + '<polygon points="' + pts(I.ringX(2.25, 0, 0, 0.56)) + '" fill="#e8e2cc"/>' +
    '<polygon points="' + pts(I.ringX(2.25, 0, 0, 0.48)) + '" fill="url(#e-water)"/><polygon points="' + pts(I.ringX(2.25, 0, 0, 0.48)) + '" fill="url(#m-caustic)" opacity=".5"/>' +
    '<path class="m-flow" d="' + I.path([[-2.1, 0, 0.66], [2.1, 0, 0.66]]) + '" stroke="#9be0ff" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
    '<path d="' + I.path([[-2.2, 0.35, 0.6], [2.2, 0.35, 0.6]]) + '" stroke="rgba(255,255,255,.25)" stroke-width="3" stroke-linecap="round"/>';
  const coil = I.box(-0.85, -0.5, 0.64, 1.7, 1.0, 0.26, { top: '#e7b07a', left: 'url(#e-copper)', right: '#9c6536', stroke: 'rgba(255,255,255,.4)', sw: 0.6 }) +
    [0, 1, 2, 3, 4].map((k) => '<path d="' + I.path([[-0.7 + k * 0.35, -0.5, 0.9], [-0.7 + k * 0.35, 0.5, 0.9]]) + '" stroke="#9c6536" stroke-width=".8"/>').join('');
  const elec = I.tubeY(0.6, 1.0, 0, 0, 0.13, '#c9d3e3', '#eef2f8') + I.tubeY(1.0, 1.08, 0, 0, 0.07, '#cccf07', '#e5e88a');
  const [rx0, ry0] = I.p(0.9, 0.7, 2.45);
  const conv = I.cyl(0, 0, 0.7, 0.2, 0.55, 'url(#e-pipe)', '#e1e7f1') +
    I.box(-0.85, -0.65, 1.25, 1.7, 1.3, 1.05, { top: '#f7f9fc', left: '#eef2f8', right: 'url(#e-side)', stroke: 'rgba(255,255,255,.6)', sw: 0.6 }) +
    rect(I, 'y', 0.651, -0.65, 0.65, 1.45, 2.12, '#0f1b33') + rect(I, 'y', 0.652, -0.52, 0.52, 1.6, 1.78, '#cccf07', 'class="lcd"') + rect(I, 'y', 0.652, -0.52, 0.1, 1.86, 1.98, '#5d7bb8') +
    [-0.4, 0, 0.4].map((x) => I.ellipse(x, 0.66, 1.33, 0.05, '#9fb0cf')).join('') +
    '<g class="readout" aria-hidden="true"><path d="M' + f(rx0) + ' ' + f(ry0) + 'l26 -20" stroke="#16264a" stroke-width="1"/><rect x="' + f(rx0 + 26) + '" y="' + f(ry0 - 34) + '" width="78" height="28" rx="8" fill="#0f1b33"/><text x="' + f(rx0 + 65) + '" y="' + f(ry0 - 15) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#cccf07" font-family="ui-monospace, monospace">12,4 L/s</text></g>';
  const flangeOut = I.tubeX(2.25, 2.6, 0, 0, 0.95, 'url(#e-flange)', '#b3c0d6') + bolts(2.6, 0.78) + I.tubeX(2.6, 3.4, 0, 0, 0.5, 'url(#e-pipe)', '#203562') +
    '<polygon points="' + pts(I.ringX(3.4, 0, 0, 0.4)) + '" fill="url(#e-water)"/><polygon class="m-rip" points="' + pts(I.ringX(3.4, 0, 0, 0.22)) + '" fill="none" stroke="#e8f8ff" stroke-width="1.2"/>';
  const svg =
    shadow(I, 0, 0, -1.1, 3.4) +
    part(I, 0, 'brida-in', 'Brida de entrada', [-1.6, 0, 0], flangeIn, [-2.4, -0.9, 0.3], -1) +
    part(I, 1, 'tubo', 'Tubo de medición', [0, 0, 0], tube, [-1.2, 0.3, -0.6], -1) +
    part(I, 2, 'electrodos', 'Electrodos', [0, 1.5, 0], elec, [0, 1.05, 0.1], -1) +
    part(I, 3, 'bobina', 'Bobinas', [0, 0, 1.5], coil, [0.85, 0, 0.9], 1) +
    part(I, 4, 'convertidor', 'Convertidor', [0, 0, 2.9], conv, [-0.85, 0.65, 2.3], -1) +
    part(I, 5, 'brida-out', 'Brida de salida', [1.6, 0, 0], flangeOut, [2.6, 0.9, -0.3], 1);
  const parts: Part[] = [
    { id: 'brida-in', name: 'Brida de entrada', body: 'Une el caudalímetro a la cañería de descarga de la captación, aguas arriba.', props: [['Unión', 'Apernada'], ['Instalación', 'Tramo recto antes del equipo']] },
    { id: 'tubo', name: 'Tubo de medición', body: 'Tramo por donde pasa toda el agua de la descarga. Su revestimiento interior aísla el agua del cuerpo metálico.', props: [['Paso', 'Libre, sin partes móviles'], ['Pérdida de carga', 'Prácticamente nula']] },
    { id: 'electrodos', name: 'Electrodos', body: 'Captan el voltaje que induce el agua al pasar por el campo magnético. De esa señal sale el caudal instantáneo.', props: [['Ubicación', 'A ambos lados del tubo'], ['Señal', 'Proporcional a la velocidad']] },
    { id: 'bobina', name: 'Bobinas', body: 'Generan un campo magnético que atraviesa el tubo. El agua en movimiento induce un voltaje proporcional a su velocidad.', props: [['Principio', 'Ley de Faraday'], ['Desgaste', 'Sin piezas que se gasten']] },
    { id: 'convertidor', name: 'Convertidor con pantalla', body: 'Transforma la señal en caudal y volumen totalizado, los muestra en pantalla y los envía al logger.', props: [['Muestra', 'Caudal y totalizado'], ['Salida', 'Pulsos o 4-20 mA al logger']] },
    { id: 'brida-out', name: 'Brida de salida', body: 'Cierra el tramo de medición. Por aquí sale el agua ya medida.', props: [['Unión', 'Apernada'], ['Estado', 'Agua medida en tiempo real']] },
  ];
  return { svg, parts, viewBox: '-60 0 560 380' };
}

export function wellScene(flip = false): Built {
  const I = new Iso(30, 200, 385, false);
  I.grain = false;
  if (flip) { I.fx = -1; I.ox = 420 - I.ox; }
  labelFlip = true;
  let casing = I.cyl(0, 0, 0, 0.78, 7, 'url(#e-casing)', '#c9d3e3') + I.ellipse(0, 0, 7, 0.62, '#16264a');
  for (let z = 0.4; z < 2.6; z += 0.28) casing += '<path d="' + I.path([[0.35, 0.78, z], [-0.25, 0.78, z]]) + '" stroke="#3d4f73" stroke-width="2.2" stroke-linecap="round"/>';
  const head = I.cyl(0, 0, 7, 1.05, 0.22, 'url(#e-flange)', '#c9d3e3') + I.cyl(0, 0, 7.22, 0.85, 0.22, 'url(#e-pipe)', '#eef2f8') +
    I.ringX(0, 0, 0, 0, 1).map(() => '').join('') +
    [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const t = (k / 8) * Math.PI * 2; const [a, b] = I.p(Math.cos(t) * 0.94, Math.sin(t) * 0.94, 7.22); return '<circle cx="' + f(a) + '" cy="' + f(b) + '" r="2.4" fill="#5d6f93"/>'; }).join('') +
    I.cyl(0, 0, 7.44, 0.2, 0.6, 'url(#e-pipe)', '#eef2f8');
  const column = I.cyl(0, 0, 1.55, 0.17, 5.5, 'url(#e-pipe)', '#eef2f8') + '<path class="m-flow" d="' + I.path([[0, 0.17, 1.6], [0, 0.17, 7]]) + '" stroke="#9be0ff" stroke-width="2" fill="none" stroke-linecap="round"/>';
  const sensor = '<path d="' + I.path([[0.45, 0, 7], [0.45, 0, 3.2]]) + '" stroke="#16264a" stroke-width="1.4"/>' + I.cyl(0.45, 0, 2.35, 0.16, 0.85, 'url(#e-pipe)', '#ffffff') + I.cyl(0.45, 0, 2.35, 0.16, 0.16, '#cccf07', '#e5e88a');
  let pump = I.cyl(0, 0, 0.75, 0.34, 0.8, 'url(#e-pump)', '#dfe6f0') + I.cyl(0, 0, 0.15, 0.3, 0.6, '#3d4f73', '#5d6f93') + I.cyl(0, 0, 1.55, 0.2, 0.12, '#8e9bb3', '#c9d3e3');
  for (let k = 0; k < 3; k++) { const [a, b] = I.p(0, 0, 0.95 + k * 0.2); const [rx] = I.er(0.34); pump += '<path d="M' + f(a - rx) + ' ' + f(b) + 'A' + f(rx) + ' ' + f(rx * 0.577) + ' 0 0 0 ' + f(a + rx) + ' ' + f(b) + '" stroke="#cccf07" stroke-width="1.2" fill="none"/>'; }
  const svg =
    shadow(I, 0, 0, -0.1, 1.6) +
    part(I, 0, 'entubacion', 'Entubación y rejilla', [0, 0, 0], casing, [-0.55, 0.55, 1.2], -1, [30, 34]) +
    part(I, 1, 'bomba', 'Bomba sumergible', [2.2, -2.2, -0.2], pump, [0.24, 0.24, 1.2], 1) +
    part(I, 2, 'columna', 'Columna de impulsión', [1.5, -1.5, 0.6], column, [0.12, 0.12, 5.2], 1) +
    part(I, 3, 'sensor', 'Sensor de nivel', [-1.6, 1.6, 0.2], sensor, [0.45, 0.1, 2.9], -1) +
    part(I, 4, 'cabezal', 'Cabezal y brida', [0, 0, 1.6], head, [0.9, 0.5, 7.3], 1);
  const parts: Part[] = [
    { id: 'entubacion', name: 'Entubación y rejilla', body: 'El tubo que reviste la captación. En la zona del acuífero lleva una rejilla ranurada por donde entra el agua.', props: [['Función', 'Sostener las paredes de la captación'], ['Rejilla', 'En la zona del acuífero']] },
    { id: 'bomba', name: 'Bomba sumergible', body: 'Va al fondo, bajo el nivel del agua. Su motor eléctrico impulsa el agua por la columna hasta la superficie.', props: [['Ubicación', 'Bajo el nivel dinámico'], ['Energía', 'Motor eléctrico sumergido']] },
    { id: 'columna', name: 'Columna de impulsión', body: 'La tubería que sube el agua desde la bomba hasta el cabezal. Ese flujo es el que mide el caudalímetro en superficie.', props: [['Recorrido', 'De la bomba al cabezal'], ['Medición', 'Caudalímetro en la descarga']] },
    { id: 'sensor', name: 'Sensor de nivel', body: 'Sonda que cuelga de su cable bajo el nivel del agua y mide la columna de agua sobre ella. El logger la convierte en profundidad.', props: [['Mide', 'Nivel freático'], ['Conexión', 'Cable al logger']] },
    { id: 'cabezal', name: 'Cabezal y brida', body: 'Sella la boca de la captación. Por el centro sale la columna y por un costado pasa el cable del sensor.', props: [['Función', 'Sellar y sostener'], ['Salidas', 'Columna y cable del sensor']] },
  ];
  return { svg, parts, viewBox: '-70 0 560 470' };
}

export const equipDefs = '<defs>' +
  '<filter id="e-blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>' +
  '<linearGradient id="e-water" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6fd0f4"/><stop offset="1" stop-color="#1d6fae"/></linearGradient>' +
  '<linearGradient id="e-pipe" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef2f8"/><stop offset=".5" stop-color="#b3c0d6"/><stop offset="1" stop-color="#6d7fa3"/></linearGradient>' +
  '<linearGradient id="e-flange" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c3cee2"/><stop offset="1" stop-color="#5d6f93"/></linearGradient>' +
  '<linearGradient id="e-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b5ea3"/><stop offset=".55" stop-color="#203562"/><stop offset="1" stop-color="#132447"/></linearGradient>' +
  '<linearGradient id="e-side" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d5dde9"/><stop offset="1" stop-color="#aab8cf"/></linearGradient>' +
  '<linearGradient id="e-int" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a3f6c"/><stop offset="1" stop-color="#16264a"/></linearGradient>' +
  '<linearGradient id="e-pcb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#284a8a"/><stop offset="1" stop-color="#1b3263"/></linearGradient>' +
  '<linearGradient id="e-copper" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9a066"/><stop offset="1" stop-color="#b77a42"/></linearGradient>' +
  '<linearGradient id="e-casing" x1="0" x2="1"><stop offset="0" stop-color="#e6ebf3"/><stop offset=".45" stop-color="#c3cee2"/><stop offset="1" stop-color="#7c8fb3"/></linearGradient>' +
  '<linearGradient id="e-pump" x1="0" x2="1"><stop offset="0" stop-color="#8e9bb3"/><stop offset=".4" stop-color="#e6ebf3"/><stop offset="1" stop-color="#5d6f93"/></linearGradient>' +
  '</defs>';
