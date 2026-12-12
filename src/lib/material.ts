/**
 * Material compartido de las escenas isométricas: paleta, sombreado de 3 tonos,
 * oclusión, grano, cáusticas y brillo. Es la única fuente de estos valores:
 * las escenas usan PAL y los ids de MATERIAL_DEFS (se insertan una vez en BaseLayout).
 */
export const PAL = {
  navy: '#203562',
  deep: '#16264a',
  night: '#0f1b33',
  accent: '#cccf07',
  accentL: '#a8ab05',
  accentR: '#8c8f04',
  mist: '#d5deee',
  steel: ['#e1e7f1', '#b3c0d6', '#8e9bb3'],
  white: ['#ffffff', '#eef2f8', '#c5d0e3'],
  grass: ['#86b294', '#6d8f78', '#5d7d68'],
  water: ['#6fd0f4', '#3fa7d6', '#1d6fae'],
  ok: '#2f9e57',
  alert: '#a3322f',
} as const;

/** Caja de 3 tonos a partir de una terna [superior, izquierda, derecha]. */
export const faces = (t: readonly string[]) => ({ top: t[0], left: t[1], right: t[2] });

export const MATERIAL_DEFS =
  // Luz principal arriba a la izquierda: la cara superior recibe brillo en su borde trasero.
  '<linearGradient id="m-t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0b1426" stop-opacity=".08"/></linearGradient>' +
  // Cara izquierda: luz suave arriba, oclusión ambiental en la base.
  '<linearGradient id="m-l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".6" stop-color="#0b1426" stop-opacity=".04"/><stop offset="1" stop-color="#0b1426" stop-opacity=".3"/></linearGradient>' +
  // Cara derecha: en sombra, más oscura hacia la base y el fondo.
  '<linearGradient id="m-r" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#0b1426" stop-opacity=".02"/><stop offset="1" stop-color="#0b1426" stop-opacity=".36"/></linearGradient>' +
  // Cilindros verticales: borde oscuro, brillo al 30 %, sombra al lado derecho.
  '<linearGradient id="m-cyl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0b1426" stop-opacity=".22"/><stop offset=".28" stop-color="#fff" stop-opacity=".38"/><stop offset=".42" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#0b1426" stop-opacity=".42"/></linearGradient>' +
  // Tubos horizontales: brillo arriba, sombra abajo.
  '<linearGradient id="m-tube" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".3" stop-color="#fff" stop-opacity=".42"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0b1426" stop-opacity=".42"/></linearGradient>' +
  '<radialGradient id="m-cap" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="m-led" r=".5"><stop offset="0" stop-color="#f4f7a0"/><stop offset=".35" stop-color="#cccf07" stop-opacity=".9"/><stop offset="1" stop-color="#cccf07" stop-opacity="0"/></radialGradient>' +
  '<pattern id="m-grain" width="128" height="128" patternUnits="userSpaceOnUse"><image href="/textures/grano.png" width="128" height="128"/></pattern>' +
  '<pattern id="m-caustic" width="192" height="192" patternUnits="userSpaceOnUse"><image href="/textures/causticas.png" width="192" height="192"/></pattern>' +
  '<filter id="m-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>' +
  '<filter id="m-softer" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="12"/></filter>';
