import { Iso, pts, qrCells } from '../lib/iso';

export type Part = { id: string; name: string; body: string; props: [string, string][] };
type Built = { svg: string; parts: Part[]; viewBox: string };

const part = (I: Iso, id: string, label: string, ex: [number, number, number], inner: string) => {
  const [dx, dy] = I.v(...ex);
  return '<g class="part" data-part="' + id + '" tabindex="0" role="button" aria-label="' + label + '" style="--ex:' + dx.toFixed(1) + 'px;--ey:' + dy.toFixed(1) + 'px">' + inner + '</g>';
};

export function loggerScene(): Built {
  const I = new Iso(30, 215, 175);
  const qr = qrCells(13, 5);
  // Etiqueta con QR en la cara frontal de la puerta (plano y = 1.3)
  const y = 1.3, x0 = 0.35, z0 = 0.45, cell = 0.075;
  let qrSvg = I.poly([[0.25, y, 0.35], [1.45, y, 0.35], [1.45, y, 1.75], [0.25, y, 1.75]], '#ffffff', 'stroke="#16264a" stroke-width=".8"');
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) if (qr[i][j]) {
    const xx = x0 + j * cell, zz = z0 + (12 - i) * cell;
    qrSvg += I.poly([[xx, y, zz], [xx + cell, y, zz], [xx + cell, y, zz + cell], [xx, y, zz + cell]], '#16264a');
  }
  const [lx, ly] = I.p(0.3, y, 1.95);
  qrSvg += '<text aria-hidden="true" transform="matrix(0.866 0.5 0 1 ' + lx.toFixed(1) + ' ' + ly.toFixed(1) + ')" font-size="7" font-weight="700" fill="#16264a" font-family="Lato, sans-serif">CÓDIGO DGA</text>';
  const [bx, by] = I.p(1.55, y, 3.45);
  const brand = '<text aria-hidden="true" transform="matrix(0.866 0.5 0 1 ' + bx.toFixed(1) + ' ' + by.toFixed(1) + ')" font-size="9" font-weight="900" fill="#203562" font-family="Lato, sans-serif">SMART HYDRO</text>';
  let traces = '';
  for (let k = 0; k < 6; k++) traces += '<path d="' + I.path([[0.55, 0.76, 1.8 + k * 0.3], [1 + (k % 3) * 0.4, 0.76, 1.8 + k * 0.3], [1.2 + (k % 3) * 0.4, 0.76, 2 + k * 0.3]]) + '" stroke="#cccf07" stroke-width=".9" fill="none" opacity=".75"/>';
  let pins = '';
  for (let k = 0; k < 6; k++) pins += I.box(1.15 + k * 0.13, 0.8, 2.22, 0.05, 0.12, 0.08, { top: '#e8e9a0', left: '#cccf07', right: '#a8ab05' });

  const svg =
    part(I, 'gabinete', 'Gabinete IP67', [0, 0, 0],
      I.box(0, 0, 0, 3, 1.2, 4, { top: '#f4f6fa', left: '#2a3d66', right: '#cfd8e7' }) +
      I.cyl(0.6, 1.0, -0.35, 0.12, 0.35, '#5d6f93', '#9fb0cf') + I.cyl(1.4, 1.0, -0.35, 0.12, 0.35, '#5d6f93', '#9fb0cf') + I.cyl(2.2, 1.0, -0.35, 0.12, 0.35, '#5d6f93', '#9fb0cf')) +
    part(I, 'placa', 'Placa de montaje', [0, 1.1, 0], I.box(0.2, 0.55, 0.2, 2.6, 0.08, 3.6, { top: '#c3cee2', left: '#9fb0cf', right: '#7c8fb3' })) +
    part(I, 'tarjeta', 'Tarjeta electrónica', [0, 2.2, 0.2], I.box(0.4, 0.66, 1.6, 2.2, 0.08, 2.1, { top: '#2d4a85', left: '#203562', right: '#16264a' }) + traces) +
    part(I, 'bateria', 'Batería de respaldo', [-0.6, 2.0, -0.4], I.box(0.4, 0.66, 0.3, 1.3, 0.5, 1.0, { top: '#5d6f93', left: '#3d4f73', right: '#2c3a57' }) + '<text></text>') +
    part(I, 'modem', 'Módem de comunicaciones', [0.8, 2.0, -0.4], I.box(1.9, 0.66, 0.3, 0.8, 0.4, 1.0, { top: '#e1e7f1', left: '#b3c0d6', right: '#8e9bb3' }) + '<path d="' + I.path([[2.3, 0.86, 1.3], [2.3, 0.86, 2.6]]) + '" stroke="#16264a" stroke-width="2.4" stroke-linecap="round"/>') +
    part(I, 'chip', 'Chip datalogger', [0, 3.2, 0.9], I.box(1.1, 0.74, 2.3, 0.85, 0.14, 0.7, { top: '#3a3f4d', left: '#1c1f27', right: '#2a2e38' }) + pins + '<circle class="chip-led" cx="' + I.p(1.25, 0.88, 2.85)[0].toFixed(1) + '" cy="' + I.p(1.25, 0.88, 2.85)[1].toFixed(1) + '" r="2" fill="#7CFF9B"/>') +
    part(I, 'puerta', 'Puerta con etiqueta QR de la DGA', [0, 4.2, 0],
      I.box(0, 1.2, 0, 3, 0.1, 4, { top: '#f4f6fa', left: '#ffffff', right: '#dbe3ef' }) + qrSvg + brand +
      I.ellipse(2.6, 1.3, 3.6, 0.06, '#7CFF9B', 'class="led"') + I.box(1.7, 1.3, 1.9, 1.0, 0.04, 0.6, { top: '#c3cee2', left: '#0f1b33', right: '#0f1b33' }));

  const parts: Part[] = [
    { id: 'gabinete', name: 'Gabinete IP67', body: 'Caja sellada contra polvo y agua, con prensaestopas para los cables del caudalímetro y del sensor de nivel.', props: [['Protección', 'IP67'], ['Montaje', 'Poste o muro'], ['Entradas', 'Prensaestopas selladas']] },
    { id: 'placa', name: 'Placa de montaje', body: 'Soporte interior donde se fijan la electrónica, la batería y el módem, ordenados para mantención en terreno.', props: [['Material', 'Metálica, aislada'], ['Uso', 'Orden y mantención rápida']] },
    { id: 'tarjeta', name: 'Tarjeta electrónica', body: 'Recibe las señales del caudalímetro (pulsos o analógica) y del sensor de nivel, y las entrega al datalogger.', props: [['Entradas', 'Pulsos, 4-20 mA, digitales'], ['Función', 'Acondicionar las señales']] },
    { id: 'chip', name: 'Chip datalogger', body: 'El cerebro de la estación: registra cada medición con fecha y hora, la respalda en memoria y prepara el envío.', props: [['Registro', 'Fecha, hora y valor'], ['Respaldo', 'Memoria local si falla la red'], ['Salida', 'Hacia Ikolu y la DGA']] },
    { id: 'bateria', name: 'Batería de respaldo', body: 'Mantiene la estación funcionando de noche o ante cortes de energía, cargada por el panel solar.', props: [['Carga', 'Panel solar'], ['Uso', 'Autonomía ante cortes']] },
    { id: 'modem', name: 'Módem de comunicaciones', body: 'Transmite los datos por red celular, red local o satélite, según lo que tenga disponible el punto.', props: [['Redes', 'Celular, local o satelital'], ['Antena', 'Externa, orientable']] },
    { id: 'puerta', name: 'Puerta con etiqueta QR', body: 'La etiqueta identifica la obra con su código DGA; al escanear el QR se identifica el punto en terreno.', props: [['Etiqueta', 'Código de obra DGA y QR'], ['Indicador', 'Luz de estado de transmisión']] },
  ];
  return { svg, parts, viewBox: '0 0 400 420' };
}

export function meterScene(): Built {
  const I = new Iso(40, 200, 220);
  const r = 0.7;
  const inner = I.ringX(3.6, 0, 0, 0.4);
  const water = '<polygon points="' + pts(inner) + '" fill="url(#m-water)"/>' + '<polygon class="m-rip" points="' + pts(I.ringX(3.6, 0, 0, 0.22)) + '" fill="none" stroke="#e8f8ff" stroke-width="1.2"/>';
  const [tx, ty] = I.p(-0.62, 0.6, 1.6);
  const svg =
    part(I, 'brida-in', 'Brida de entrada', [-1.6, 0, 0], I.tubeX(-2.6, -2.2, 0, 0, 0.95, '#5d6f93', '#9fb0cf') + I.tubeX(-3.6, -2.6, 0, 0, 0.5, 'url(#m-pipe)', '#c9d3e3')) +
    part(I, 'tubo', 'Tubo de medición', [0, 0, 0], I.tubeX(-2.2, 2.2, 0, 0, r, 'url(#m-body)', '#2d4a85') + '<path class="m-flow" d="' + I.path([[-2.2, 0, r - 0.02], [2.2, 0, r - 0.02]]) + '" stroke="#7fd6ff" stroke-width="3" fill="none" stroke-linecap="round"/>') +
    part(I, 'bobina', 'Bobinas', [0, 0, 1.5], I.box(-0.9, -0.55, 0.62, 1.8, 1.1, 0.26, { top: '#d9a066', left: '#b77a42', right: '#9c6536' })) +
    part(I, 'electrodos', 'Electrodos', [0, 1.1, 0], I.box(-0.15, 0.68, -0.15, 0.3, 0.22, 0.3, { top: '#e1e7f1', left: '#c9d3e3', right: '#9fb0cf' }) + I.ellipse(0, 0.95, 0, 0.05, '#cccf07')) +
    part(I, 'convertidor', 'Convertidor con pantalla', [0, 0, 3], I.cyl(0, 0, 0.88, 0.22, 0.4, 'url(#m-pipe)', '#c9d3e3') +
      I.box(-0.8, -0.6, 1.28, 1.6, 1.2, 1.0, { top: '#f4f6fa', left: '#ffffff', right: '#cfd8e7' }) +
      I.poly([[-0.65, 0.6, 1.45], [0.65, 0.6, 1.45], [0.65, 0.6, 2.12], [-0.65, 0.6, 2.12]], '#0f1b33') +
      '<text aria-hidden="true" class="meter-read" transform="matrix(0.866 0.5 0 1 ' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ')" font-size="12" fill="#cccf07" font-family="monospace">12,4 L/s</text>') +
    part(I, 'brida-out', 'Brida de salida', [1.6, 0, 0], I.tubeX(2.2, 2.6, 0, 0, 0.95, '#5d6f93', '#9fb0cf') + I.tubeX(2.6, 3.6, 0, 0, 0.5, 'url(#m-pipe)', '#203562') + '<g class="m-cap">' + water + '</g>');
  const parts: Part[] = [
    { id: 'tubo', name: 'Tubo de medición', body: 'Tramo por donde pasa toda el agua de la descarga. Su revestimiento interior aísla el agua del cuerpo metálico.', props: [['Paso', 'Libre, sin partes móviles'], ['Pérdida de carga', 'Prácticamente nula']] },
    { id: 'bobina', name: 'Bobinas', body: 'Generan un campo magnético que atraviesa el tubo. El agua en movimiento induce un voltaje proporcional a su velocidad.', props: [['Principio', 'Ley de Faraday'], ['Desgaste', 'Sin piezas que se gasten']] },
    { id: 'electrodos', name: 'Electrodos', body: 'Captan el voltaje inducido en el agua. De esa señal sale el caudal instantáneo.', props: [['Ubicación', 'A ambos lados del tubo'], ['Señal', 'Proporcional a la velocidad']] },
    { id: 'convertidor', name: 'Convertidor con pantalla', body: 'Transforma la señal en caudal y volumen totalizado, los muestra en pantalla y los envía al logger.', props: [['Muestra', 'Caudal y totalizado'], ['Salida', 'Pulsos o 4-20 mA al logger']] },
    { id: 'brida-in', name: 'Brida de entrada', body: 'Une el caudalímetro a la cañería de descarga del pozo, aguas arriba.', props: [['Unión', 'Apernada'], ['Instalación', 'Tramo recto antes del equipo']] },
    { id: 'brida-out', name: 'Brida de salida', body: 'Cierra el tramo de medición. Por aquí se ve el agua saliendo, ya medida.', props: [['Unión', 'Apernada'], ['Estado', 'Agua medida en tiempo real']] },
  ];
  return { svg, parts, viewBox: '0 0 420 360' };
}
