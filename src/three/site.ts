import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, M2, waterNormal, qrTex } from './tex';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Paleta 3D: mismos tonos que styles/tokens.css y lib/material.ts. */
export const COL = {
  navy: 0x203562, deep: 0x16264a, night: 0x0f1b33, accent: 0xcccf07, mist: 0xd5deee,
  steel: 0xb3c0d6, steelD: 0x8e9bb3, white: 0xeef2f8, water: 0x3fa7d6, waterL: 0x6fd0f4,
  soil: 0x8a6a4c, ok: 0x2f9e57, copper: 0xc07a3a, pcb: 0x23604a,
};

export type Focus = { t: [number, number, number]; d: number; az: number; pol: number };
type Part = { id: string; g: THREE.Group; ex: THREE.Vector3; mats: THREE.MeshStandardMaterial[]; kids: { o: THREE.Object3D; base: THREE.Vector3; ex: THREE.Vector3; explicit: boolean; iso?: THREE.Vector3 }[]; clones: Map<THREE.Material, THREE.Material> };
export type Built = { root: THREE.Group; parts: Map<string, Part>; lines: THREE.Line[]; hot: THREE.Sprite[]; water: THREE.Mesh[]; tick?: (now: number) => void; set?: (k: string, v: string) => void };
export type ViewerOpts = {
  mode: 'recorrido' | 'hero' | 'equip' | 'tx' | 'ops' | 'sec';
  ids?: string[]; names?: string[];
  kind?: 'logger' | 'caudalimetro' | 'pozo';
  steps?: string[]; shiftX?: number; shiftY?: number;
};

const FOCUS: Record<string, Focus> = {
  pozo: { t: [-0.3, -1.2, 0], d: 39, az: 38, pol: 64 },
  acuifero: { t: [3.2, -6.0, 0.6], d: 21, az: 34, pol: 72 },
  bomba: { t: [3.2, -6.9, 0.3], d: 13, az: 30, pol: 78 },
  nivel: { t: [3.3, -5.9, 0.3], d: 13, az: 38, pol: 74 },
  columna: { t: [3.2, -3.2, 0.3], d: 21, az: 32, pol: 78 },
  cabezal: { t: [3.2, 0.6, -0.2], d: 12, az: 42, pol: 60 },
  caudalimetro: { t: [1.3, 1.1, 0], d: 12.5, az: 30, pol: 62 },
  logger: { t: [0.2, 1.9, -2.4], d: 17, az: 62, pol: 58 },
  senal: { t: [-1.8, 2.2, -1.6], d: 25, az: 30, pol: 62 },
  hero: { t: [0, -1.6, 0], d: 33, az: 38, pol: 60 },
  tx: { t: [0, 2.2, -0.3], d: 24, az: 24, pol: 64 },
  ops: { t: [0.1, 0.9, 0.2], d: 17, az: 26, pol: 60 },
  sec: { t: [0, 0.4, 0], d: 27, az: 20, pol: 54 },
  desarme: { t: [0, -0.5, 0], d: 44, az: 36, pol: 64 },
};

function label(text: string, bg = '#16264a', fg = '#ffffff') {
  const c = document.createElement('canvas'); c.height = 96;
  let x = c.getContext('2d')!;
  x.font = '700 44px Lato, system-ui, sans-serif';
  c.width = Math.max(256, Math.ceil(x.measureText(text).width) + 72);
  x = c.getContext('2d')!;
  x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, c.width - 8, 88, 44); x.fill();
  x.strokeStyle = '#cccf07'; x.lineWidth = 4; x.stroke();
  x.fillStyle = fg; x.font = '700 44px Lato, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(1.9 * (c.width / 256), 0.71, 1); s.renderOrder = 10;
  return s;
}
function ringSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = 'rgba(204,207,7,.28)'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill();
  x.fillStyle = '#cccf07'; x.beginPath(); x.arc(64, 64, 26, 0, 7); x.fill();
  x.strokeStyle = '#16264a'; x.lineWidth = 8; x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(0.8, 0.8, 1); s.renderOrder = 11;
  return s;
}

/** Constructor común: piezas con desplazamiento de desarme y materiales propios por pieza (el resaltado no se contagia). */
function builder() {
  const root = new THREE.Group();
  const parts = new Map<string, Part>();
  const owner = new Map<THREE.Material, string>();
  const water: THREE.Mesh[] = [];
  const part = (id: string, ex: [number, number, number], step = id) => {
    const g = new THREE.Group(); g.userData.step = step; root.add(g);
    const p: Part = { id, g, ex: new THREE.Vector3(...ex), mats: [], kids: [], clones: new Map() }; parts.set(id, p); return p;
  };
  const mesh = (p: Part, geo: THREE.BufferGeometry, m0: THREE.Material, x: number, y: number, z: number, ex?: [number, number, number]) => {
    let m = m0;
    const own = owner.get(m0);
    if (own === undefined) owner.set(m0, p.id);
    else if (own !== p.id) { m = p.clones.get(m0) ?? m0.clone(); p.clones.set(m0, m); }
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z);
    const tr = (m as THREE.MeshStandardMaterial).transparent;
    if (tr || (m as THREE.MeshPhysicalMaterial).transmission > 0 || m.opacity < 1) o.userData.see = true;
    o.castShadow = !tr; o.receiveShadow = true; p.g.add(o);
    if (m instanceof THREE.MeshStandardMaterial && !p.mats.includes(m)) p.mats.push(m);
    p.kids.push({ o, base: o.position.clone(), ex: new THREE.Vector3(...(ex ?? [0, 0, 0])), explicit: !!ex });
    return o;
  };
  return { root, parts, part, mesh, water };
}
const box = (w: number, h: number, d: number, r = 0) => (r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d));
const cyl = (r: number, h: number, s = 40, open = false) => new THREE.CylinderGeometry(r, r, h, s, 1, open);
const X = (g: THREE.BufferGeometry) => g.rotateZ(Math.PI / 2);

/** Brida con pernos, eje x. */
function flange(mesh: ReturnType<typeof builder>['mesh'], p: Part, x: number, y: number, z: number, r: number, metal: THREE.Material, ex?: [number, number, number]) {
  mesh(p, X(cyl(r, 0.08, 48)), metal, x, y, z, ex);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; mesh(p, X(cyl(0.035, 0.12, 10)), metal, x, y + Math.cos(a) * r * 0.78, z + Math.sin(a) * r * 0.78, ex); }
}

type B = ReturnType<typeof builder>;
type V3 = [number, number, number];
const V = THREE.Vector3;
/** Ubica una geometría (posición y giro) antes de fusionarla. */
const T = (g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(1, 1, 1)));
const norm = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; };
/** Fusiona detalles pequeños (pernos, tornillos, cables) en una sola malla: más detalle con las mismas llamadas de dibujo. */
function mm(b: B, p: Part, geos: THREE.BufferGeometry[], m: THREE.Material, ex?: V3) {
  const g = mergeGeometries(geos.map(norm))!; g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new V()); g.translate(-c.x, -c.y, -c.z);
  return b.mesh(p, g, m, c.x, c.y, c.z, ex);
}
/** Sombra de contacto sobre el suelo (no se puede seleccionar). */
function blob(b: B, p: Part, x: number, y: number, z: number, w: number, d = w, o = 0.38) {
  const m = b.mesh(p, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), M2.blob(o), x, y, z); m.userData.nopick = true; m.castShadow = false; m.receiveShadow = false; return m;
}
/** Zona de clic invisible y más gruesa para piezas delgadas. */
function proxy(b: B, p: Part, geo: THREE.BufferGeometry, x: number, y: number, z: number) {
  const m = b.mesh(p, geo, new THREE.MeshBasicMaterial({ visible: false }), x, y, z); m.castShadow = false; m.receiveShadow = false; m.userData.proxy = true; return m;
}
/** Logger en poste: gabinete biselado con techo, puerta, bisagras, tornillos, prensaestopas con cables, antena LTE y panel solar con marco. */
function loggerKit(b: B, p: Part, x: number, z: number, H: number, ex: boolean) {
  const E = (v: V3) => (ex ? v : undefined);
  const yB = H * 0.48, zf = z + 0.2;
  const pg = [T(cyl(0.055, H, 18), x, H / 2, z), T(new THREE.SphereGeometry(0.058, 14, 8), x, H, z), T(box(0.36, 0.035, 0.36), x, 0.018, z)];
  for (const [dx, dz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) pg.push(T(cyl(0.018, 0.06, 6), x + dx, 0.05, z + dz));
  for (const yy of [yB - 0.32, yB + 0.32]) { pg.push(T(new THREE.TorusGeometry(0.07, 0.012, 6, 20), x, yy, z, Math.PI / 2)); pg.push(T(box(0.05, 0.05, 0.16), x, yy, z + 0.1)); }
  pg.push(T(box(0.05, 0.05, 0.42), x, H - 0.08, z - 0.16, 0.55));
  mm(b, p, pg, M2.galv());
  mm(b, p, [T(box(0.72, 0.92, 0.3, 0.05), x, yB, zf)], M2.paint(0xf4f6fa, 0.36), E([0, 0, 0.25]));
  mm(b, p, [T(box(0.8, 0.04, 0.4, 0.015), x, yB + 0.49, zf + 0.02, 0.12)], M2.paint(0xe3e8ef, 0.4), E([0, 0.35, 0.25]));
  mm(b, p, [T(box(0.66, 0.86, 0.03, 0.012), x, yB, zf + 0.165)], M2.paint(0xeaeef5, 0.3), E([0, 0, 0.7]));
  const hw = [T(box(0.04, 0.14, 0.03, 0.01), x - 0.29, yB, zf + 0.19), T(cyl(0.016, 0.03, 10), x - 0.29, yB, zf + 0.21, Math.PI / 2)];
  for (const yy of [yB - 0.3, yB + 0.3]) hw.push(T(cyl(0.018, 0.12, 10), x + 0.345, yy, zf + 0.16));
  for (const [dx, dy] of [[-0.29, -0.39], [0.29, -0.39], [-0.29, 0.39], [0.29, 0.39]]) hw.push(T(cyl(0.014, 0.012, 10), x + dx, yB + dy, zf + 0.182, Math.PI / 2));
  mm(b, p, hw, M2.steel(0xcfd6e2), E([0, 0, 0.72]));
  b.mesh(p, new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshStandardMaterial({ map: qrTex(), roughness: 0.6 }), x + 0.12, yB - 0.17, zf + 0.183, E([0, 0, 0.74]));
  b.mesh(p, new THREE.PlaneGeometry(0.5, 0.035), M.emissive(COL.accent, COL.accent, 0.35), x, yB + 0.31, zf + 0.183, E([0, 0, 0.74]));
  b.mesh(p, new THREE.SphereGeometry(0.03, 12, 8), M.emissive(COL.ok, COL.ok, 1.4), x + 0.22, yB + 0.17, zf + 0.186, E([0, 0, 0.74]));
  const gl: THREE.BufferGeometry[] = [];
  for (const dx of [-0.2, 0, 0.2]) {
    gl.push(T(cyl(0.04, 0.04, 6), x + dx, yB - 0.48, zf), T(new THREE.CylinderGeometry(0.022, 0.034, 0.06, 12), x + dx, yB - 0.53, zf));
    gl.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(x + dx, yB - 0.56, zf), new V(x + dx * 0.6, yB - 0.8, zf - 0.04), new V(x + dx * 0.2, yB - 1.05, z + 0.08), new V(x, 0.06, z + 0.08)]), 20, 0.014, 6));
  }
  mm(b, p, gl, M2.rubber(), E([0, -0.25, 0.25]));
  const ax = x + 0.27, az = zf - 0.06, ay = yB + 0.51;
  mm(b, p, [T(cyl(0.03, 0.05, 12), ax, ay + 0.02, az), T(new THREE.CylinderGeometry(0.012, 0.022, 0.55, 10), ax, ay + 0.32, az), T(new THREE.SphereGeometry(0.02, 10, 6), ax, ay + 0.6, az)], M2.rubber(0x10172a), E([0, 0.9, 0]));
  const py = H + 0.1, tilt = -0.55;
  const pan = (g: THREE.BufferGeometry) => T(g.rotateX(tilt), x, py, z - 0.05);
  b.mesh(p, pan(box(1.1, 0.03, 0.74)), M2.solar(), 0, 0, 0, E([0, 0.6, 0]));
  mm(b, p, [pan(T(box(1.14, 0.045, 0.03), 0, 0, 0.385)), pan(T(box(1.14, 0.045, 0.03), 0, 0, -0.385)), pan(T(box(0.03, 0.045, 0.8), 0.57)), pan(T(box(0.03, 0.045, 0.8), -0.57)), pan(T(box(0.9, 0.03, 0.05), 0, -0.035, 0))], M2.steel(0xe3e8ef, 0.35), E([0, 0.6, 0]));
  return { ant: new V(ax, ay + 0.62, az), box: new V(x, yB, zf) };
}
/** Caudalímetro electromagnético en línea (eje x): carrete, bridas con pernos y tuercas, convertidor con pantalla. */
function flowKit(b: B, p: Part, cx: number, y: number, z: number, ex: boolean) {
  const E = (v: V3) => (ex ? v : undefined);
  b.mesh(p, X(cyl(0.27, 0.62, 40)), M2.paint(COL.navy, 0.28), cx, y, z);
  mm(b, p, [T(X(cyl(0.285, 0.03, 40)), cx - 0.29, y, z), T(X(cyl(0.285, 0.03, 40)), cx + 0.29, y, z)], M2.rubber(), undefined);
  for (const s of [-1, 1]) {
    const fx = cx + s * 0.36, g = [T(X(cyl(0.36, 0.07, 48)), fx, y, z), T(X(cyl(0.2, 0.12, 32)), fx + s * 0.07, y, z)];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, yy = y + Math.cos(a) * 0.28, zz = z + Math.sin(a) * 0.28; g.push(T(X(cyl(0.02, 0.2, 8)), fx, yy, zz), T(X(cyl(0.034, 0.03, 6)), fx - 0.06, yy, zz), T(X(cyl(0.034, 0.03, 6)), fx + 0.06, yy, zz)); }
    mm(b, p, g, M2.steel(0xd5dce6, 0.32), E([s * 0.45, 0, 0]));
  }
  mm(b, p, [T(cyl(0.07, 0.22, 16), cx, y + 0.36, z)], M2.steel(0xb9c4d4), E([0, 0.4, 0]));
  mm(b, p, [T(box(0.5, 0.32, 0.36, 0.06), cx, y + 0.62, z)], M2.paint(0xf4f6fa, 0.32), E([0, 0.55, 0]));
  b.mesh(p, new THREE.PlaneGeometry(0.34, 0.17), M2.lcd(), cx - 0.03, y + 0.65, z + 0.182, E([0, 0.55, 0]));
  mm(b, p, [T(cyl(0.02, 0.02, 10), cx + 0.18, y + 0.68, z + 0.185, Math.PI / 2), T(cyl(0.02, 0.02, 10), cx + 0.18, y + 0.6, z + 0.185, Math.PI / 2), T(cyl(0.035, 0.06, 6), cx + 0.17, y + 0.45, z)], M2.rubber(0x2a3550), E([0, 0.55, 0]));
}
/** Válvula de compuerta con volante (eje x). */
function valveKit(b: B, p: Part, cx: number, y: number, z: number, ex?: V3) {
  const g = [T(new THREE.SphereGeometry(0.17, 20, 14), cx, y, z), T(X(cyl(0.22, 0.05, 32)), cx - 0.16, y, z), T(X(cyl(0.22, 0.05, 32)), cx + 0.16, y, z), T(cyl(0.07, 0.32, 16), cx, y + 0.25, z), T(cyl(0.02, 0.2, 8), cx, y + 0.5, z)];
  mm(b, p, g, M2.paint(0x2c4a7c, 0.35), ex);
  const w = [T(new THREE.TorusGeometry(0.16, 0.018, 8, 32), cx, y + 0.58, z, Math.PI / 2)];
  for (let i = 0; i < 4; i++) w.push(T(box(0.32, 0.015, 0.015), cx, y + 0.58, z, 0, (i * Math.PI) / 4));
  mm(b, p, w, M.emissive(COL.accent, COL.accent, 0.08), ex);
}
/** Terreno: rocas, matas de pasto y arbustos fusionados (pocas mallas). */
function groundKit(b: B, p: Part, spots: [number, number][], seed = 3) {
  let sd = seed; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const rocks: THREE.BufferGeometry[] = [], tufts: THREE.BufferGeometry[] = [], bush: THREE.BufferGeometry[] = [];
  spots.forEach(([x, z], i) => {
    const k = 0.12 + r() * 0.18; const g = new THREE.DodecahedronGeometry(k, 0); g.scale(1, 0.6 + r() * 0.3, 0.8 + r() * 0.4);
    rocks.push(T(g, x, k * 0.3, z, r(), r() * 3, r()));
    if (i % 2 === 0) rocks.push(T(new THREE.DodecahedronGeometry(k * 0.5, 0), x + 0.25, k * 0.15, z + 0.12, r(), r(), r()));
    for (let t = 0; t < 5; t++) tufts.push(T(new THREE.ConeGeometry(0.03, 0.18 + r() * 0.12, 4), THREE.MathUtils.clamp(x + (r() - 0.5) * 0.9, -5.8, 5.8), 0.1, THREE.MathUtils.clamp(z + (r() - 0.5) * 0.9, -3.8, 3.8), (r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4));
    if (i % 3 === 1) bush.push(T(new THREE.IcosahedronGeometry(0.2 + r() * 0.1, 0), x - 0.35, 0.14, z - 0.2), T(new THREE.IcosahedronGeometry(0.15, 0), x - 0.12, 0.1, z - 0.32));
  });
  const rm = M.rock([1, 1]); rm.flatShading = true; rm.color.setHex(0xb8c0cc);
  mm(b, p, rocks, rm); mm(b, p, tufts, M2.leaf(0x6ea35a)); if (bush.length) mm(b, p, bush, M2.leaf(0x4f8a52));
}
/** Textura de frente de servidor: bahías de disco, rejilla de ventilación y ranuras. */
const srvTex = () => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d')!;
  x.fillStyle = '#1a2740'; x.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 8; i++) { const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#2b3b5c'); g.addColorStop(1, '#141f36'); x.fillStyle = g; x.fillRect(14 + i * 40, 8, 34, 48); x.strokeStyle = 'rgba(190,205,230,.35)'; x.lineWidth = 1.5; x.strokeRect(14 + i * 40, 8, 34, 48); x.fillStyle = '#0b1220'; x.fillRect(20 + i * 40, 44, 22, 5); }
  x.fillStyle = '#0a1120'; for (let j = 0; j < 5; j++) for (let i = 0; i < 16; i++) x.fillRect(342 + i * 8, 8 + j * 10, 5, 5);
  x.fillStyle = '#26375a'; x.fillRect(478, 10, 26, 44);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
/** Textura de panel de parcheo: dos filas de puertos RJ45. */
const patchTex = () => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d')!;
  x.fillStyle = '#20293a'; x.fillRect(0, 0, 512, 64);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { x.fillStyle = '#0a0f1a'; x.fillRect(14 + i * 41, 8 + r * 28, 30, 20); x.fillStyle = '#3b4a66'; x.fillRect(20 + i * 41, 20 + r * 28, 18, 6); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
/** Placa discreta con el nombre Ikolu. */
const plateTex = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d')!;
  x.fillStyle = '#16264a'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#cccf07'; x.fillRect(0, 56, 256, 8);
  x.fillStyle = '#ffffff'; x.font = '800 38px Lato, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Ikolu', 128, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
let _srv: THREE.Texture | null = null, _pat: THREE.Texture | null = null, _plt: THREE.Texture | null = null;
const ledAnims: { m: THREE.MeshStandardMaterial; ph: number; sp: number }[] = [];
/**
 * Rack de servidores Ikolu: gabinete de metal oscuro, laterales, patas, servidores 1U/2U apilados
 * (frentes con bahías, rejillas, orejas y LED), panel de parcheo con cables de colores y switch con luces.
 * (x, yb, z): centro de la base. Devuelve el punto superior donde llega el enlace de transmisión.
 * slide: los servidores salen como cajones al separarse (hero).
 */
function rackKit(b: B, p: Part, x: number, yb: number, z: number, s: number, slide: boolean) {
  const W = 1.15 * s, D = 0.95 * s, H = 2.05 * s, t = 0.06 * s;
  const frame = M2.paint(0x1b2740, 0.42), side = M2.paint(0x243352, 0.5), metal = M2.steel(0xc9d2de, 0.35);
  const zf = z + D / 2;
  const stay: V3 | undefined = slide ? [0, 0, 0] : undefined;
  const feet: THREE.BufferGeometry[] = [];
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) feet.push(T(cyl(0.05 * s, 0.1 * s, 12), x + dx * (W / 2 - 0.12 * s), yb + 0.05 * s, z + dz * (D / 2 - 0.12 * s)));
  mm(b, p, feet, M2.rubber(0x0d1220), stay);
  b.mesh(p, box(W + 0.04 * s, 0.08 * s, D + 0.04 * s, 0.02 * s), frame, x, yb + 0.14 * s, z, stay);
  const y0 = yb + 0.18 * s, top = y0 + H;
  mm(b, p, [T(box(t, H, D, 0.01), x - W / 2 + t / 2, y0 + H / 2, z), T(box(t, H, D, 0.01), x + W / 2 - t / 2, y0 + H / 2, z), T(box(W, H, t), x, y0 + H / 2, z - D / 2 + t / 2), T(box(W + 0.05 * s, 0.07 * s, D + 0.05 * s, 0.02), x, top + 0.035 * s, z)], side);
  mm(b, p, [T(box(0.09 * s, H, 0.09 * s, 0.01), x - W / 2 + 0.045 * s, y0 + H / 2, zf - 0.045 * s), T(box(0.09 * s, H, 0.09 * s, 0.01), x + W / 2 - 0.045 * s, y0 + H / 2, zf - 0.045 * s), T(box(W, 0.09 * s, 0.09 * s, 0.01), x, top - 0.045 * s, zf - 0.045 * s), T(box(W, 0.07 * s, 0.09 * s, 0.01), x, y0 + 0.035 * s, zf - 0.045 * s)], frame, stay);
  const rails: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) rails.push(T(box(0.05 * s, H - 0.1 * s, 0.02 * s), x + sx * (W / 2 - 0.13 * s), y0 + H / 2, zf - 0.1 * s));
  mm(b, p, rails, metal, stay);
  b.mesh(p, new THREE.PlaneGeometry(W - 2 * t, H - 0.08 * s), M.matte(0x070c16, 0.9), x, y0 + H / 2, z - D / 2 + t + 0.005, stay);
  const iw = W - 0.3 * s, srv = M2.paint(0x2a3854, 0.36);
  const face = new THREE.MeshPhysicalMaterial({ map: (_srv ??= srvTex()), roughness: 0.32, metalness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const zfront = z + 0.04 * s + 0.36 * s;
  const unit = (yy: number, h: number, kind: 'srv' | 'patch' | 'switch', i: number) => {
    const ex: V3 | undefined = slide ? [0, 0, (0.55 + i * 0.22) * s] : undefined;
    b.mesh(p, box(iw, h - 0.025 * s, 0.72 * s, 0.012 * s), srv, x, yy, z + 0.04 * s, ex);
    const fm = kind === 'patch' ? new THREE.MeshStandardMaterial({ map: (_pat ??= patchTex()), roughness: 0.4, metalness: 0.3 }) : face;
    b.mesh(p, new THREE.PlaneGeometry(iw - 0.02 * s, h - 0.045 * s), fm, x, yy, zfront + 0.002, ex);
    const ears: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) { ears.push(T(box(0.06 * s, h - 0.04 * s, 0.015 * s), x + sx * (iw / 2 + 0.03 * s), yy, zfront)); ears.push(T(cyl(0.009 * s, 0.02 * s, 8), x + sx * (iw / 2 + 0.03 * s), yy + h * 0.22, zfront + 0.012 * s, Math.PI / 2)); ears.push(T(box(0.025 * s, h * 0.55, 0.03 * s, 0.006), x + sx * (iw / 2 - 0.05 * s), yy, zfront + 0.02 * s)); }
    mm(b, p, ears, metal, ex);
    return ex;
  };
  const rows: { y: number; h: number; kind: 'srv' | 'patch' | 'switch' }[] = [
    { y: 0, h: 0.3, kind: 'switch' }, { y: 0.3, h: 0.34, kind: 'srv' }, { y: 0.64, h: 0.34, kind: 'srv' }, { y: 0.98, h: 0.34, kind: 'srv' }, { y: 1.32, h: 0.26, kind: 'patch' },
  ];
  const uh = (H - 0.12 * s) / 1.58;
  const ledCols = [0x2fdf6a, 0x3aa0ff, 0xcccf07];
  rows.forEach((r, i) => {
    const yy = y0 + 0.06 * s + (r.y + r.h / 2) * uh, hh = r.h * uh;
    const ex = unit(yy, hh, r.kind, i);
    if (r.kind === 'patch') return;
    for (let k = 0; k < 3; k++) {
      const m = new THREE.MeshStandardMaterial({ color: ledCols[k], emissive: ledCols[k], emissiveIntensity: 1.4, roughness: 0.3 });
      ledAnims.push({ m, ph: i * 1.3 + k * 2.1, sp: 1.6 + ((i + k) % 3) * 0.9 });
      const lx = r.kind === 'switch' ? x - iw / 2 + (0.1 + k * 0.07) * s : x + iw / 2 - (0.2 - k * 0.05) * s;
      b.mesh(p, new THREE.SphereGeometry(0.018 * s, 8, 6), m, lx, yy + (r.kind === 'switch' ? hh * 0.25 : 0), zfront + 0.012 * s, ex);
    }
    if (r.kind === 'switch') for (let k = 0; k < 10; k++) {
      const m = new THREE.MeshStandardMaterial({ color: 0x2fdf6a, emissive: 0x2fdf6a, emissiveIntensity: 1.2, roughness: 0.3 });
      ledAnims.push({ m, ph: k * 0.7, sp: 2.2 + (k % 4) * 0.6 });
      b.mesh(p, box(0.035 * s, 0.018 * s, 0.01), m, x - iw / 2 + (0.36 + k * 0.065) * s, yy - hh * 0.22, zfront + 0.01 * s, ex);
    }
  });
  const py = y0 + 0.06 * s + (1.32 + 0.13) * uh, sy = y0 + 0.06 * s + 0.15 * uh;
  const cols = [0x2f7fd6, 0xd6b52f, 0xd64f4f, 0x3fae5a, 0xdedede, 0x8a5fd6];
  cols.forEach((c, i) => {
    const px = x - iw / 2 + (0.12 + i * 0.13) * s, sx2 = x - iw / 2 + (0.34 + i * 0.065) * s, zo = zf + 0.03 * s;
    const sd = i < 3 ? -1 : 1, ex2 = x + sd * (iw / 2 + 0.02 * s);
    const curve = new THREE.CatmullRomCurve3([new V(px, py - 0.05 * s, zo), new V(px + sd * 0.05 * s, py - 0.22 * s, zo + 0.05 * s), new V(ex2 + sd * 0.12 * s, (py + sy) / 2, zo - 0.02 * s), new V(sx2 + sd * 0.1 * s, sy + 0.2 * s, zo + 0.04 * s), new V(sx2, sy + 0.03 * s, zo)]);
    b.mesh(p, new THREE.TubeGeometry(curve, 28, 0.014 * s, 6), new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }), 0, 0, 0, stay);
  });
  const plate = b.mesh(p, new THREE.PlaneGeometry(0.5 * s, 0.125 * s), new THREE.MeshStandardMaterial({ map: (_plt ??= plateTex()), roughness: 0.4, metalness: 0.2 }), x, top - 0.045 * s, zf + 0.004, stay);
  plate.castShadow = false;
  return new V(x, top + 0.07 * s, z);
}
const blinkLeds = (now: number) => { for (const l of ledAnims) l.m.emissiveIntensity = 0.35 + 1.25 * (0.5 + 0.5 * Math.sin((now / 1000) * l.sp + l.ph)) ** 3; };

/** Modelo compartido del punto de captación
 (recorrido y hero). Unidades aproximadas en metros, y hacia arriba. */
export function buildSite(hero: boolean, rich: boolean): Built {
  const { root, parts, part, mesh, water } = builder();
  const CX = 1.5;
  const layers: [string, number, number, () => THREE.Material, number][] = [
    ['capa-pasto', 0, -0.3, () => M.grass([4, 1.4]), 1.3],
    ['capa-suelo', -0.3, -2.3, () => M.soil('#8a6a4c', 28, [3, 0.8]), 0.9],
    ['capa-arcilla', -2.3, -4.7, () => M.soil('#c4a77c', 36, [3, 0.9]), 0.5],
    ['capa-grava', -4.7, -7.8, () => M.soil('#8f9a9c', 200, [3, 1]), 0],
  ];
  for (const [id, top, bot, mk, lift] of layers) {
    const p = part(id, [0, lift, 0], id === 'capa-grava' ? 'acuifero' : id);
    const h = top - bot, y = (top + bot) / 2, m = mk();
    mesh(p, box(12, h, 4), m, 0, y, -2);
    mesh(p, box(6 + CX, h, 4), m, (-6 + CX) / 2, y, 2);
  }
  const pasto = parts.get('capa-pasto')!;
  groundKit({ root, parts, part, mesh, water }, pasto, [[-5.3, -3.5], [5.4, -3.4], [-0.9, 3.5], [-5.6, 1.3], [2.0, -3.6], [-2.9, 3.6], [-1.2, -3.6], [4.2, -3.3], [-4.8, -1.8]]);
  for (const [x, z, w] of [[-3.6, 1.0, 2.9], [3.2, 0, 2.3], [0.2, -2.4, 1.0]] as const) blob({ root, parts, part, mesh, water }, pasto, x, 0.012, z, w);
  const rock = part('capa-roca', [0, -0.5, 0]);
  mesh(rock, box(12, 1.4, 8), M.rock([4, 1]), 0, -8.5, 0);
  const aq = part('acuifero', [0, 0, 0]);
  const wf = M.water(false, 0.38);
  mesh(aq, box(6 - CX, 2.4, 0.04), wf, (6 + CX) / 2, -6.6, 0.03);
  mesh(aq, box(0.04, 2.4, 4), wf, CX + 0.03, -6.6, 2);
  const table = mesh(aq, box(6 - CX, 0.03, 4), M.water(false, 0.5), (6 + CX) / 2, -5.4, 2); water.push(table);

  const P = 3.2;
  const metal = M.metal(0xdfe6f0), metalD = M.metal(0x9aa8bf, 0.38);
  const pozo = part('pozo', [0, 0, 0]);
  mesh(pozo, cyl(0.42, 8.1, 48, true), M.glass(0.28), P, -3.75, 0);
  const scrM = mesh(pozo, new THREE.CylinderGeometry(0.43, 0.43, 1.9, 36, 1, true), M2.slot(), P, -6.75, 0); scrM.userData.see = true;
  mm({ root, parts, part, mesh, water }, pozo, [-1.4, -3.0, -4.6, -5.8, -7.7].map((yy) => T(new THREE.TorusGeometry(0.435, 0.03, 8, 48), P, yy, 0, Math.PI / 2)), M2.steel(0xc9d2de, 0.35)).userData.see = true;
  const w = mesh(aq, cyl(0.39, 2.4, 40), M.water(rich, 0.55), P, -6.6, 0); water.push(w);

  const bomba = part('bomba', [0, 0, 3.2]);
  mesh(bomba, cyl(0.2, 1.0, 40), M2.paint(COL.navy, 0.35), P, -6.7, 0, [0, 0.35, 0]);
  for (const yy of [-6.3, -7.1]) mesh(bomba, cyl(0.215, 0.05, 40), metal, P, yy, 0, [0, 0.35, 0]);
  mm({ root, parts, part, mesh, water }, bomba, [-6.5, -6.7, -6.9].map((yy) => T(new THREE.TorusGeometry(0.205, 0.012, 6, 32), P, yy, 0, Math.PI / 2)).concat([T(box(0.05, 1.5, 0.03), P + 0.2, -6.85, 0.02)]), M2.steel(0x9aa8bf), [0, 0.35, 0]);
  mm({ root, parts, part, mesh, water }, bomba, [T(cyl(0.195, 0.1, 32, true), P, -7.22, 0)], M2.slot(), [0, -0.35, 0]);
  mesh(bomba, cyl(0.19, 0.55, 40), metal, P, -7.45, 0, [0, -0.35, 0]);
  const col = part('columna', [0, 0, 2.2]);
  mesh(col, cyl(0.085, 7.1, 24), metalD, P, -2.65, 0);
  for (let yy = -5.6; yy < 0; yy += 1.4) mesh(col, cyl(0.11, 0.08, 24), metalD, P, yy, 0);
  proxy({ root, parts, part, mesh, water }, col, cyl(0.17, 7.0, 10), P, -2.65, 0);
  const niv = part('nivel', [1.2, 0, 2.6]);
  proxy({ root, parts, part, mesh, water }, niv, cyl(0.09, 6.8, 8), P + 0.27, -3.0, 0.12);
  mesh(niv, cyl(0.07, 0.36, 24), M.plastic(COL.accent, 0.35), P + 0.27, -6.4, 0.12);
  mesh(niv, cyl(0.012, 6.6, 6), M.matte(COL.night), P + 0.27, -2.9, 0.12);
  mesh(niv, new THREE.TorusGeometry(0.39, 0.02, 8, 48).rotateX(Math.PI / 2), M.emissive(COL.waterL, COL.water, 0.5), P, -5.4, 0);

  const B0 = { root, parts, part, mesh, water };
  const cab = part('cabezal', [0, 1.6, 0]);
  mesh(cab, box(1.7, 0.25, 1.7, 0.06), M.concrete([1, 1]), P, 0.12, -0.35, [0, -0.3, 0]);
  mm(B0, cab, [T(cyl(0.45, 0.22, 48), P, 0.33, 0)], M2.steel(0xc4cdd9, 0.38), [0, 0.1, 0]);
  const fl = [T(cyl(0.58, 0.08, 48), P, 0.47, 0)];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, bx = P + Math.cos(a) * 0.49, bz = Math.sin(a) * 0.49; fl.push(T(cyl(0.03, 0.16, 8), bx, 0.48, bz), T(cyl(0.05, 0.04, 6), bx, 0.53, bz)); }
  mm(B0, cab, fl, M2.steel(0xdfe6f0, 0.3), [0, 0.2, 0]);
  mm(B0, cab, [T(cyl(0.1, 0.26, 24), P, 0.64, 0), T(cyl(0.14, 0.05, 24), P, 0.53, 0), T(new THREE.TorusGeometry(0.25, 0.1, 14, 20, Math.PI / 2), P - 0.25, 0.75, 0)], M2.steel(0x9aa8bf, 0.36), [0, 0.5, 0]);
  mm(B0, cab, [T(cyl(0.022, 0.24, 8), P + 0.3, 0.62, 0.22), T(cyl(0.09, 0.05, 28), P + 0.3, 0.8, 0.22, Math.PI / 2)], M2.steel(0xdfe6f0), [0, 0.5, 0.2]);
  mesh(cab, new THREE.CircleGeometry(0.078, 28), M2.dial(), P + 0.3, 0.8, 0.247, [0, 0.5, 0.2]);
  mm(B0, cab, [T(cyl(0.04, 0.08, 6), P + 0.27, 0.55, 0.12)], M2.rubber(), [0, 0.3, 0]);

  const cau = part('caudalimetro', [-0.6, 2.4, 0.8]);
  const pipeM = M2.steel(0x9aa8bf, 0.36);
  mm(B0, cau, [T(X(cyl(0.1, 0.46, 24)), 1.96, 1.0, 0), T(X(cyl(0.1, 0.44, 24)), 2.73, 1.0, 0)], pipeM, [0.4, 0, 0]);
  mm(B0, cau, [T(X(cyl(0.1, 3.12, 24)), -0.69, 1.0, 0), T(new THREE.TorusGeometry(0.25, 0.1, 14, 20, Math.PI / 2), -2.25, 0.75, 0, 0, 0, Math.PI / 2), T(cyl(0.1, 0.7, 24), -2.5, 0.4, 0)], pipeM, [-0.4, 0, 0]);
  flowKit(B0, cau, 1.3, 1.0, 0, true);
  valveKit(B0, cau, 2.35, 1.0, 0, [0.4, 0.2, 0]);
  const sup: THREE.BufferGeometry[] = [];
  for (const sx of [0, -1.5]) sup.push(T(cyl(0.035, 0.86, 10), sx, 0.45, 0), T(box(0.26, 0.04, 0.18), sx, 0.88, 0), T(box(0.22, 0.08, 0.22, 0.02), sx, 0.04, 0), T(new THREE.TorusGeometry(0.11, 0.012, 6, 16, Math.PI), sx, 1.0, 0, 0, Math.PI / 2));
  mm(B0, cau, sup, M2.galv(), [-0.2, -0.2, 0]);

  const log = part('logger', [-1.5, 1.2, -0.8]);
  const lk0 = loggerKit(B0, log, 0.2, -2.4, 3.0, true);

  const sen = part('senal', [0, 1.2, 0]);
  const ik = new THREE.Vector3(-4.4, 3.75, -1.4), dga = new THREE.Vector3(-6.5, 3.3, -0.8);
  const haloTex = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(150,190,255,.55)'); g.addColorStop(0.45, 'rgba(110,160,240,.22)'); g.addColorStop(1, 'rgba(80,130,220,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
  const halo = (px: number, py: number, pz: number, w: number, h: number) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.set(px, py, pz); sp.scale.set(w, h, 1); sp.userData.nopick = true; sen.g.add(sp); };
  halo(ik.x, ik.y + 0.35, ik.z - 0.7, 3.4, 3.6);
  halo(dga.x, dga.y, dga.z - 0.4, 2.0, 2.0);
  const plat = (px: number, py: number, pz: number, r: number) => { const m = mesh(sen, new THREE.CylinderGeometry(r, r * 0.92, 0.05, 40), new THREE.MeshPhysicalMaterial({ color: 0x9fc3ff, transparent: true, opacity: 0.28, roughness: 0.2, metalness: 0.1, depthWrite: false }), px, py, pz); m.userData.nopick = true; m.castShadow = false; const e = mesh(sen, new THREE.TorusGeometry(r, 0.012, 6, 48).rotateX(Math.PI / 2), M.emissive(0x6fd0f4, 0x6fd0f4, 0.7), px, py, pz); e.userData.nopick = true; e.castShadow = false; };
  plat(ik.x, ik.y - 0.75 - 0.16, ik.z, 0.95);
  plat(dga.x, dga.y - 0.62, dga.z, 0.62);
  const ikTop = rackKit(B0, sen, ik.x, ik.y - 0.75, ik.z, 0.95, true);
  const lk = label('Ikolu'); lk.position.set(ik.x, ikTop.y + 0.75, ik.z); sen.g.add(lk);
  mesh(sen, box(0.7, 0.9, 0.12, 0.03), M2.paint(0xffffff), dga.x, dga.y, dga.z);
  const ld = label('DGA', '#ffffff', '#16264a'); ld.position.set(dga.x, dga.y + 0.85, dga.z); sen.g.add(ld);
  const lines: THREE.Line[] = [];
  const arc = (a: THREE.Vector3, b: THREE.Vector3, lift: number) => {
    const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += lift;
    const pts = new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(40);
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: COL.accent, dashSize: 0.22, gapSize: 0.18 }));
    l.computeLineDistances(); sen.g.add(l); lines.push(l);
  };
  arc(lk0.ant.clone(), ikTop.clone().add(new THREE.Vector3(0.2, 0.02, 0.1)), 1.4);
  arc(ikTop.clone().add(new THREE.Vector3(-0.45, -0.1, 0)), dga.clone().add(new THREE.Vector3(0.3, 0.3, 0)), 0.8);

  const tq = part('estanque', [-0.8, 0.9, 0.6]);
  const tm = M2.ribbed(14); tm.side = THREE.DoubleSide;
  mesh(tq, cyl(1.0, 1.4, 56, true), tm, -3.6, 0.8, 1.0);
  mm(B0, tq, [T(new THREE.TorusGeometry(1.0, 0.045, 10, 56), -3.6, 1.5, 1.0, Math.PI / 2), T(new THREE.TorusGeometry(1.0, 0.04, 10, 56), -3.6, 0.13, 1.0, Math.PI / 2), T(new THREE.TorusGeometry(1.008, 0.016, 6, 56), -3.6, 0.58, 1.0, Math.PI / 2), T(new THREE.TorusGeometry(1.008, 0.016, 6, 56), -3.6, 1.04, 1.0, Math.PI / 2)], M2.galv(0.35));
  mesh(tq, cyl(1.14, 0.1, 48), M.concrete([2, 1]), -3.6, 0.05, 1.0);
  const lad: THREE.BufferGeometry[] = [];
  for (const sz of [-0.15, 0.15]) lad.push(T(cyl(0.02, 1.75, 8), 1.08, 0.95, sz));
  for (let yy = 0.3; yy < 1.8; yy += 0.25) lad.push(T(cyl(0.014, 0.3, 6), 1.08, yy, 0, Math.PI / 2));
  lad.push(T(new THREE.TorusGeometry(0.15, 0.02, 6, 12, Math.PI), 1.0, 1.82, 0, 0, Math.PI / 2));
  mm(B0, tq, lad.map((g) => T(g, -3.6, 0, 1.0, 0, -0.75, 0)), M2.galv(0.4), [0.3, 0, 0.3]);
  const tw = mesh(tq, cyl(0.96, 0.04, 48), M.water(false, 0.85), -3.6, 1.32, 1.0); water.push(tw);

  const hot: THREE.Sprite[] = [];
  if (hero) {
    const ex = part('entorno', [0, 1.3, 0]);
    const mtn = new THREE.MeshStandardMaterial({ color: 0x8e9bb3, roughness: 0.9, flatShading: true, map: M.rock([1, 1]).map });
    const snow = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.7, flatShading: true });
    for (const [x, z, r, h] of [[-4.2, -3.0, 1.6, 2.5], [-2.0, -3.3, 1.2, 2.1], [4.6, -3.0, 1.3, 2.6]] as const) {
      mesh(ex, new THREE.ConeGeometry(r, h, 7), mtn, x, h / 2, z);
      mesh(ex, new THREE.ConeGeometry(r * 0.34, h * 0.34, 7), snow, x, h - h * 0.17 + 0.01, z);
    }
    const tr: THREE.BufferGeometry[] = [], lf: THREE.BufferGeometry[] = [], lf2: THREE.BufferGeometry[] = [];
    const treeSpots: [number, number, number][] = [];
    for (const [x, z, s] of [[-5.2, 2.8, 1], [-4.6, 3.4, 0.8], [-5.4, -0.6, 0.9], [5.3, -1.0, 0.85], [-1.6, 3.3, 0.75]] as const) {
      treeSpots.push([x, z, s]);
      tr.push(T(new THREE.CylinderGeometry(0.06 * s, 0.1 * s, 0.66 * s, 8), x, 0.27 * s, z));
      lf.push(T(new THREE.ConeGeometry(0.6 * s, 0.9 * s, 8), x, 0.85 * s, z, 0, s, 0), T(new THREE.ConeGeometry(0.48 * s, 0.8 * s, 8), x, 1.3 * s, z, 0, s * 2, 0), T(new THREE.ConeGeometry(0.32 * s, 0.6 * s, 8), x, 1.7 * s, z));
    }
    for (const [x, z, s] of [[-0.6, 3.3, 0.8], [-3.0, -3.5, 0.7], [5.2, -2.2, 0.6]] as const) { treeSpots.push([x, z, s]); tr.push(T(new THREE.CylinderGeometry(0.05 * s, 0.08 * s, 0.76 * s, 8), x, 0.32 * s, z)); lf2.push(T(new THREE.IcosahedronGeometry(0.45 * s, 1), x, 0.95 * s, z), T(new THREE.IcosahedronGeometry(0.3 * s, 1), x + 0.25 * s, 0.8 * s, z + 0.1)); }
    mm(B0, ex, tr, M2.leaf(0x6b4f38));
    for (const [x, z, s] of treeSpots) blob(B0, ex, x, 0.012, z, 1.1 * s, 1.1 * s, 0.42); mm(B0, ex, lf, M2.leaf(0x4f8662)); mm(B0, ex, lf2, M2.leaf(0x7aa35a));
    for (const [id, pos] of [['cabezal', [P, 1.5, 0]], ['caudalimetro', [1.3, 1.9, 0]], ['logger', [0.2, 2.25, -1.9]]] as const) {
      const s = ringSprite(); s.position.set(pos[0], pos[1], pos[2]); s.userData.step = id; root.add(s); hot.push(s);
    }
  }
  return { root, parts, lines, hot, water, tick: blinkLeds };
}

/** Equipos para el desarme 3D: mismos ids de pieza que scenes/equip.ts. */
export function buildEquip(kind: 'logger' | 'caudalimetro' | 'pozo', rich: boolean): Built {
  const { root, parts, part, mesh, water } = builder();
  const metal = M.metal(0xdfe6f0), metalD = M.metal(0x9aa8bf, 0.38);
  if (kind === 'logger') {
    const gab = part('gabinete', [0, 0, 0]), wm = M2.paint(0xffffff);
    mesh(gab, box(1.4, 1.8, 0.08, 0.03), wm, 0, 0, -0.3);
    for (const sx of [-1, 1]) mesh(gab, box(0.08, 1.8, 0.62, 0.03), wm, sx * 0.66, 0, 0);
    for (const sy of [-1, 1]) mesh(gab, box(1.4, 0.08, 0.62, 0.03), wm, 0, sy * 0.86, 0);
    for (const xx of [-0.35, 0, 0.35]) mesh(gab, cyl(0.06, 0.14, 16), M.plastic(COL.night), xx, -0.96, 0);
    for (const sy of [-1, 1]) mesh(gab, box(0.06, 0.3, 0.08, 0.02), metalD, -0.72, sy * 0.55, 0.2);
    const pl = part('placa', [0, 0, 0.5]);
    mesh(pl, box(1.15, 1.5, 0.04, 0.01), M2.galv(0.5), 0, 0, -0.24);
    mm({ root, parts, part, mesh, water }, pl, [T(box(1.0, 0.05, 0.03), 0, -0.45, -0.2)].concat([0, 1, 2, 3, 4, 5, 6, 7].map((i) => T(box(0.07, 0.12, 0.08, 0.01), -0.42 + i * 0.1, -0.45, -0.16))), M2.rubber(0x3a4a6e), undefined);
    const tj = part('tarjeta', [0, 0, 1.1]);
    mesh(tj, box(0.72, 0.5, 0.03, 0.01), M2.pcb(), -0.12, 0.3, -0.2);
    for (let i = 0; i < 6; i++) mesh(tj, box(0.07, 0.05, 0.04), M.plastic(0x3a4a5e), -0.4 + i * 0.1, 0.1, -0.17);
    for (let i = 0; i < 4; i++) mesh(tj, cyl(0.025, 0.06, 10).rotateX(Math.PI / 2), M.plastic(0xd8dde6), 0.1, 0.44 - i * 0.07, -0.17);
    const ch = part('chip', [0, 0.35, 1.7]);
    mesh(ch, box(0.18, 0.18, 0.04, 0.01), M.plastic(0x1a1f2b, 0.3), -0.18, 0.34, -0.16);
    const bt = part('bateria', [-1.1, -0.2, 0.6]);
    mesh(bt, box(0.5, 0.32, 0.28, 0.03), M.plastic(0x2a3140, 0.4), 0.0, -0.45, -0.08);
    for (const xx of [-0.14, 0.14]) mesh(bt, cyl(0.03, 0.05, 12), M.plastic(xx < 0 ? COL.accent : 0xa3322f), xx, -0.27, -0.08);
    const md = part('modem', [1.1, 0.3, 0.7]);
    mesh(md, box(0.32, 0.42, 0.12, 0.02), M2.paint(COL.navy, 0.3), 0.4, 0.25, -0.15);
    mesh(md, cyl(0.02, 0.35, 8), M.plastic(COL.night), 0.5, 0.6, -0.15);
    const pu = part('puerta', [0, 0, 2.2]);
    mesh(pu, box(1.42, 1.82, 0.05, 0.02), M2.paint(COL.mist, 0.45), 0, 0, 0.33);
    mesh(pu, new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshStandardMaterial({ map: qrTex(), roughness: 0.6 }), 0, -0.25, 0.36);
    mesh(pu, new THREE.SphereGeometry(0.045, 14, 10), M.emissive(COL.ok, COL.ok, 1.4), 0.48, 0.68, 0.36);
    mesh(pu, box(0.08, 0.28, 0.05, 0.02), metalD, 0.6, 0, 0.38);
  } else if (kind === 'caudalimetro') {
    const tb = part('tubo', [0, 0, 0]);
    mesh(tb, X(cyl(0.36, 1.2, 56)), M2.paint(COL.navy, 0.3), 0, 0, 0);
    mesh(tb, X(cyl(0.29, 1.22, 48, true)), M.matte(0x1a1f2b, 0.6), 0, 0, 0);
    flange(mesh, part('brida-in', [-1.2, 0, 0]), -0.66, 0, 0, 0.56, metal);
    flange(mesh, part('brida-out', [1.2, 0, 0]), 0.66, 0, 0, 0.56, metal);
    const bo = part('bobina', [0, 0, 0]);
    for (const sy of [-1, 1]) mesh(bo, cyl(0.2, 0.08, 32), M.metal(COL.copper, 0.3), 0, sy * 0.4, 0, [0, sy * 0.9, 0]);
    const el = part('electrodos', [0, 0, 0]);
    for (const sz of [-1, 1]) mesh(el, cyl(0.05, 0.14, 16).rotateX(Math.PI / 2), metal, 0, 0, sz * 0.38, [0, 0, sz * 0.9]);
    const cv = part('convertidor', [0, 1.6, 0]);
    mesh(cv, cyl(0.08, 0.3, 16), metalD, 0, 0.5, 0);
    mesh(cv, box(0.62, 0.42, 0.36, 0.05), M2.paint(0xffffff), 0, 0.82, 0);
    mesh(cv, box(0.42, 0.22, 0.02, 0.01), M.emissive(COL.night, COL.accent, 0.7), 0, 0.84, 0.18);
  } else {
    const en = part('entubacion', [0, 0, 0]);
    mesh(en, cyl(0.36, 4.2, 48, true), M.glass(0.3), 0, 0, 0);
    mesh(en, new THREE.CylinderGeometry(0.37, 0.37, 1.3, 32, 10, true), new THREE.MeshStandardMaterial({ color: COL.steelD, wireframe: true, metalness: 0.6 }), 0, -1.35, 0);
    const wv = mesh(en, cyl(0.34, 1.9, 40), M.water(rich, 0.5), 0, -1.1, 0); water.push(wv);
    const bo = part('bomba', [1.3, 0, 0.4]);
    mesh(bo, cyl(0.2, 0.8, 40), M2.paint(COL.navy, 0.35), 0, -1.4, 0);
    mesh(bo, cyl(0.18, 0.45, 40), metal, 0, -2.0, 0);
    const co = part('columna', [-1.1, 0.3, 0.3]);
    mesh(co, cyl(0.075, 3.2, 24), metalD, 0, 0.6, 0);
    for (let yy = -0.6; yy < 2; yy += 0.8) mesh(co, cyl(0.1, 0.06, 24), metalD, 0, yy, 0);
    const se = part('sensor', [1.1, 0.2, 1.0]);
    mesh(se, cyl(0.06, 0.3, 24), M.plastic(COL.accent, 0.35), 0.22, -0.8, 0.08);
    mesh(se, cyl(0.01, 2.8, 6), M.matte(COL.night), 0.22, 0.75, 0.08);
    const ca = part('cabezal', [0, 1.2, 0]);
    mesh(ca, cyl(0.5, 0.12, 48), metal, 0, 2.15, 0);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; mesh(ca, cyl(0.03, 0.18, 10), metal, Math.cos(a) * 0.42, 2.18, Math.sin(a) * 0.42); }
    mesh(ca, box(1.3, 0.16, 1.3, 0.04), M.concrete([1, 1]), 0, 2.0, 0);
  }
  return { root, parts, lines: [], hot: [], water };
}


/** Transmisión: losa con logger, Ikolu y los tres caminos (celular, red local, satélite). */
export function buildTx(): Built {
  const { root, parts, part, mesh, water } = builder();
  const metal = M.metal(0xdfe6f0), metalD = M.metal(0x9aa8bf, 0.38);
  const base = part('base', [0, 0, 0]);
  mesh(base, box(11, 0.5, 6.5, 0.12), M.concrete([4, 2]), 0, -0.25, 0);
  mesh(base, box(10.6, 0.06, 6.1, 0.03), M.grass([4, 2]), 0, 0.03, 0);
  // Logger con panel solar
  const txL = loggerKit({ root, parts, part, mesh, water }, base, -3.6, 1.0, 2.6, false);
  // Ikolu
  const ikTop = rackKit({ root, parts, part, mesh, water }, base, 3.6, 0.06, -0.8, 1.0, false);
  const lk = label('Ikolu'); lk.position.set(3.6, ikTop.y + 0.7, -0.8); base.g.add(lk);
  const routes: { curve: THREE.Curve<THREE.Vector3>; dots: THREE.Mesh[]; g: THREE.Group }[] = [];
  const lines: THREE.Line[] = [];
  const route = (g: THREE.Group, pts: THREE.Vector3[]) => {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3);
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(80)), new THREE.LineDashedMaterial({ color: COL.navy, dashSize: 0.18, gapSize: 0.14 }));
    l.computeLineDistances(); g.add(l); lines.push(l);
    const dm = M.emissive(COL.accent, COL.accent, 1.2);
    const dots = [0, 1, 2].map(() => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), dm); g.add(d); return d; });
    routes.push({ curve, dots, g });
  };
  const ant = txL.ant.clone(), ik = ikTop.clone();
  // Celular: torre reticulada con antenas
  const ce = part('m-celular', [0, 0, 0]);
  for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) mesh(ce, cyl(0.04, 5.2, 8), metalD, x * (1 - 0) , 2.6, -2 + z);
  for (let y = 0.6; y < 5; y += 0.8) for (const r of [0, Math.PI / 2]) mesh(ce, box(0.74, 0.03, 0.03).rotateY(r), metalD, 0, y, -2);
  for (const r of [0, 2.1, 4.2]) { const a = new THREE.Mesh(box(0.16, 0.7, 0.08, 0.02), M2.paint(0xffffff)); a.position.set(Math.sin(r) * 0.42, 5.0, -2 + Math.cos(r) * 0.42); a.rotation.y = r; a.castShadow = true; ce.g.add(a); }
  route(ce.g, [ant, new THREE.Vector3(-1.8, 5.2, -0.2), new THREE.Vector3(0, 5.3, -2), new THREE.Vector3(2.2, 3.8, -1.4), ik]);
  // Red local: gateway en poste y tendido bajo
  const lo = part('m-local', [0, 0, 0]);
  mesh(lo, cyl(0.05, 1.6, 12), metalD, 0, 0.8, 1.6);
  mesh(lo, box(0.5, 0.36, 0.18, 0.04), M2.paint(COL.navy, 0.3), 0, 1.7, 1.6);
  for (const x of [-0.15, 0.15]) mesh(lo, cyl(0.015, 0.35, 6), M.plastic(COL.night), x, 2.05, 1.6);
  route(lo.g, [ant, new THREE.Vector3(-1.8, 2.6, 1.6), new THREE.Vector3(0, 2.0, 1.6), new THREE.Vector3(1.8, 2.0, 0.5), ik]);
  // Satélite de órbita baja
  const sa = part('m-satelite', [0, 0, 0]);
  const sp = new THREE.Vector3(0, 6.2, -1.2);
  mesh(sa, box(0.5, 0.5, 0.7, 0.05), metal, sp.x, sp.y, sp.z);
  for (const s of [-1, 1]) mesh(sa, box(1.3, 0.04, 0.6, 0.02), M2.solar(), sp.x + s * 0.95, sp.y, sp.z);
  const orbit = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.012, 6, 120).rotateX(Math.PI / 2 - 0.25), new THREE.MeshBasicMaterial({ color: 0x8e9bb3, transparent: true, opacity: 0.5 }));
  orbit.position.set(0, 6.2, -1.2); sa.g.add(orbit);
  route(sa.g, [ant, new THREE.Vector3(-2.2, 5.0, 0.3), sp.clone().add(new THREE.Vector3(-0.3, -0.3, 0)), new THREE.Vector3(2.4, 4.6, -1.0), ik]);
  const tick = (now: number) => {
    for (const r of routes) { if (!r.g.parent?.visible && !r.g.visible) continue; r.dots.forEach((d, i) => d.position.copy(r.curve.getPointAt(((now / 2600) + i / 3) % 1))); }
  };
  return { root, parts, lines, hot: [], water, tick: (now: number) => { tick(now); blinkLeds(now); } };
}


/** Operación y SLA: punto con caudalímetro y logger cuyo estado sigue la fase del caso; la camioneta llega en la visita a terreno. */
export function buildOps(): Built {
  const { root, parts, part, mesh, water } = builder();
  const metal = M.metal(0xdfe6f0), metalD = M.metal(0x9aa8bf, 0.38);
  const b = part('base', [0, 0, 0]);
  mesh(b, box(10, 0.5, 6.4, 0.12), M.concrete([4, 2]), 0, -0.25, 0);
  mesh(b, box(9.6, 0.06, 6.0, 0.03), M.grass([4, 2.4]), 0, 0.03, 0);
  mesh(b, box(9.6, 0.02, 1.1), M.concrete([6, 1]), 0, 0.07, 2.35);
  mesh(b, box(3.0, 0.04, 2.2, 0.02), M.matte(0x4f7d4a, 0.9), -2.9, 0.07, -0.6);
  for (let i = 0; i < 6; i++) mesh(b, box(2.8, 0.08, 0.12), M.matte(0x3f6b3c, 0.9), -2.9, 0.12, -1.5 + i * 0.36);
  // Cabezal, cañería y caudalímetro
  mesh(b, box(1.2, 0.2, 1.2, 0.04), M.concrete([1, 1]), 2.6, 0.1, -0.6);
  mesh(b, cyl(0.42, 0.12, 40), metal, 2.6, 0.26, -0.6);
  mesh(b, cyl(0.1, 0.7, 24), metalD, 2.6, 0.6, -0.6);
  mesh(b, X(cyl(0.1, 3.4, 24)), metalD, 0.95, 0.9, -0.6);
  flowKit({ root, parts, part, mesh, water }, b, 1.4, 0.9, -0.6, false);
  const flow = [0, 1, 2, 3].map(() => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M.emissive(COL.waterL, COL.water, 1)); b.g.add(d); return d; });
  // Logger con baliza de estado
  const opL = loggerKit({ root, parts, part, mesh, water }, b, 0.2, -1.9, 2.6, false);
  const beaconM = new THREE.MeshStandardMaterial({ color: 0x2f9e57, emissive: 0x2f9e57, emissiveIntensity: 1.2, roughness: 0.3 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), beaconM); beacon.position.copy(opL.ant).add(new THREE.Vector3(0, 0.12, 0)); b.g.add(beacon);
  const ringM = new THREE.MeshBasicMaterial({ color: 0x2f9e57, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  const rings = [0, 1].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.015, 6, 40), ringM); r.position.copy(beacon.position); b.g.add(r); return r; });
  // Camioneta de terreno
  const tr = part('camioneta', [0, 0, 0]);
  const tg = tr.g;
  mesh(tr, box(1.0, 0.55, 0.95, 0.08), M2.paint(0xffffff, 0.3), 0.9, 0.55, 0);
  mesh(tr, box(1.3, 0.35, 0.95, 0.06), M2.paint(0xffffff, 0.3), -0.25, 0.45, 0);
  mesh(tr, box(0.05, 0.3, 0.8), M.glass(0.7), 1.41, 0.65, 0);
  mesh(tr, box(2.3, 0.08, 0.97), M2.paint(COL.accent, 0.35), 0.3, 0.32, 0);
  mesh(tr, box(0.5, 0.35, 0.5, 0.04), M2.paint(COL.accent, 0.4), -0.35, 0.8, 0);
  for (const [x, z] of [[0.85, 0.48], [0.85, -0.48], [-0.6, 0.48], [-0.6, -0.48]]) mesh(tr, cyl(0.2, 0.14, 24).rotateX(Math.PI / 2), M.plastic(0x1a1f2b, 0.7), x, 0.2, z);
  tg.position.set(-8, 0.07, 2.35);
  const st = { phase: 'ok', flow: true, tx: -8 };
  const col = (p: string) => (p === 'fail' ? 0xa3322f : p === 'field' ? 0xe0a020 : 0x2f9e57);
  const pipeA = new THREE.Vector3(2.6, 0.9, -0.6), pipeB = new THREE.Vector3(-0.7, 0.9, -0.6);
  const set = (k: string, v: string) => {
    if (k === 'phase') { st.phase = v; const c = col(v); beaconM.color.setHex(c); beaconM.emissive.setHex(c); ringM.color.setHex(c); st.tx = v === 'field' ? -1.2 : v === 'done' ? 6 : -8; }
    if (k === 'flow') st.flow = v === '1';
  };
  let lastT = 0;
  const tick = (now: number) => {
    const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0; lastT = now;
    rings.forEach((r, i) => { const k = ((now / 1600) + i / 2) % 1; r.scale.setScalar(1 + k * 2.2); (r.material as THREE.MeshBasicMaterial).opacity = st.phase === 'fail' ? 0 : 0.5 * (1 - k); });
    beaconM.emissiveIntensity = st.phase === 'fail' ? 0.6 + 0.6 * Math.abs(Math.sin(now / 250)) : 1.1;
    flow.forEach((d, i) => { d.visible = st.flow; d.position.lerpVectors(pipeA, pipeB, ((now / 1400) + i / 4) % 1); });
    const x = tg.position.x; let nx = x + Math.sign(st.tx - x) * Math.min(Math.abs(st.tx - x), dt * 7);
    if (st.tx === -8 && x > 5.5) nx = -8;
    tg.position.x = nx; tg.visible = nx > -5.2 && nx < 5.2;
  };
  return { root, parts, lines: [], hot: [], water, tick, set };
}

/** Sectores: seis islas con su escena alrededor de Ikolu. */
export function buildSectors(ids: string[], names: string[]): Built {
  const { root, parts, part, mesh, water } = builder();
  const metal = M.metal(0xdfe6f0), metalD = M.metal(0x9aa8bf, 0.38);
  const c = part('ikolu', [0, 0, 0]);
  const ikTop = rackKit({ root, parts, part, mesh, water }, c, 0, 0.06, 0, 1.0, false);
  const lk = label('Ikolu'); lk.position.set(0, ikTop.y + 0.7, 0); c.g.add(lk);
  const lines: THREE.Line[] = [];
  let blades: THREE.Group | null = null;
  ids.forEach((id, i) => {
    const a = (i / ids.length) * Math.PI * 2 + 0.3, R = 4.6;
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    const p = part(id, [0, 0, 0]);
    mesh(p, box(2.7, 0.35, 2.7, 0.1), M.concrete([1, 1]), x, -0.17, z);
    mesh(p, box(2.55, 0.05, 2.55, 0.03), M.grass([1, 1]), x, 0.03, z);
    const at = (dx: number, dz: number) => [x + dx, z + dz] as const;
    if (id === 'sanitarias') {
      const [tx, tz] = at(-0.4, -0.2);
      for (const [lx, lz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) mesh(p, cyl(0.04, 1.3, 8), metalD, tx + lx, 0.65, tz + lz);
      mesh(p, cyl(0.55, 0.7, 40), M2.paint(0xe8f2fb, 0.35), tx, 1.65, tz);
      mesh(p, new THREE.ConeGeometry(0.58, 0.3, 40), M2.paint(COL.water, 0.35), tx, 2.15, tz);
      const [hx, hz] = at(0.6, 0.5); mesh(p, box(0.7, 0.5, 0.6, 0.04), M2.paint(0xffffff), hx, 0.3, hz);
    } else if (id === 'industrial') {
      const [fx, fz] = at(-0.1, 0);
      mesh(p, box(1.5, 0.8, 1.0, 0.05), M2.paint(0xdfe6f0, 0.5), fx, 0.45, fz);
      for (let k = 0; k < 3; k++) mesh(p, box(0.5, 0.25, 1.0).rotateZ(0.5), M2.paint(0xb3c0d6, 0.5), fx - 0.5 + k * 0.5, 0.95, fz);
      mesh(p, cyl(0.12, 1.6, 20), M.concrete([1, 1]), fx + 0.6, 1.2, fz - 0.3);
    } else if (id === 'agricola') {
      for (let k = 0; k < 6; k++) { const [rx, rz] = at(-0.9 + k * 0.36, 0); mesh(p, box(0.2, 0.16, 2.1, 0.04), M.matte(0x3f7a3a, 0.9), rx, 0.12, rz); }
      const [px, pz] = at(0, -0.9); mesh(p, X(cyl(0.03, 2.2, 8)), metalD, px, 0.6, pz);
      for (const dx of [-0.9, 0, 0.9]) mesh(p, cyl(0.025, 0.55, 8), metalD, px + dx, 0.3, pz);
    } else if (id === 'energia') {
      const [wx, wz] = at(-0.4, 0);
      mesh(p, new THREE.CylinderGeometry(0.05, 0.1, 2.4, 16), M2.paint(0xffffff), wx, 1.2, wz);
      const hub = new THREE.Group(); hub.position.set(wx, 2.4, wz + 0.12);
      for (let k = 0; k < 3; k++) { const bl = new THREE.Mesh(box(0.08, 1.0, 0.03, 0.01), M2.paint(0xffffff)); bl.position.y = 0.5; const arm = new THREE.Group(); arm.rotation.z = (k / 3) * Math.PI * 2; arm.add(bl); hub.add(arm); bl.castShadow = true; }
      p.g.add(hub); blades = hub;
      for (let k = 0; k < 2; k++) { const [sx, sz] = at(0.6, -0.5 + k * 0.7); mesh(p, box(0.8, 0.04, 0.5, 0.01).rotateX(-0.5), M2.solar(), sx, 0.35, sz); }
    } else if (id === 'pesqueras') {
      for (const [dx, dz] of [[-0.5, -0.4], [0.5, -0.4], [0, 0.55]]) {
        const [px, pz] = at(dx, dz);
        mesh(p, new THREE.TorusGeometry(0.42, 0.06, 10, 40).rotateX(Math.PI / 2), M.concrete([1, 1]), px, 0.12, pz);
        const w = mesh(p, cyl(0.4, 0.04, 40), M.water(false, 0.85), px, 0.1, pz); water.push(w);
      }
    } else {
      const [bx, bz] = at(-0.3, 0.2);
      for (let k = 0; k < 4; k++) mesh(p, box(0.9, 0.38, 0.9, 0.03), M.concrete([1, 1]), bx, 0.2 + k * 0.4, bz);
      const [cx, cz] = at(0.7, -0.6);
      mesh(p, box(0.1, 2.6, 0.1), M2.paint(COL.accent, 0.4), cx, 1.3, cz);
      mesh(p, box(1.6, 0.08, 0.1), M2.paint(COL.accent, 0.4), cx - 0.55, 2.55, cz);
    }
    const lb = label(names[i], '#ffffff', '#16264a'); lb.position.set(x, 3.0, z); lb.scale.multiplyScalar(0.9); p.g.add(lb);
    const pts = [new THREE.Vector3(x * 0.68, 0.1, z * 0.68), new THREE.Vector3(x * 0.2, 0.1, z * 0.2)];
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: COL.accent, dashSize: 0.18, gapSize: 0.12 }));
    l.computeLineDistances(); root.add(l); lines.push(l);
  });
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6, 0.12, 72), M.concrete([5, 1]));
  ground.position.y = -0.4; ground.receiveShadow = true; root.add(ground);
  const tick = (now: number) => { blinkLeds(now); if (blades) blades.rotation.z = now / 700; lines.forEach((l) => ((l.material as THREE.LineDashedMaterial).opacity = 1)); };
  return { root, parts, lines, hot: [], water, tick };
}

export function createViewer(host: HTMLElement, opts: ViewerOpts) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rich = window.innerWidth >= 900;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const cv = renderer.domElement; cv.className = 'v3d__canvas';
  cv.setAttribute('aria-hidden', 'true');
  host.appendChild(cv);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xe6eeff, 0x2a3550, 0.75));
  const sun = new THREE.DirectionalLight(0xfff6e8, 2.4);
  sun.position.set(-9, 16, 11); sun.castShadow = true;
  const sm = window.innerWidth < 700 ? 1024 : 2048;
  sun.shadow.mapSize.set(sm, sm); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9fc3ff, 0.45); fill.position.set(10, 4, 8); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xc9dcff, 0.7); rim.position.set(4, 7, -12); scene.add(rim);

  const built = opts.mode === 'equip' ? buildEquip(opts.kind ?? 'logger', rich) : opts.mode === 'tx' ? buildTx() : opts.mode === 'ops' ? buildOps() : opts.mode === 'sec' ? buildSectors(opts.ids ?? [], opts.names ?? []) : buildSite(opts.mode === 'hero', rich);
  const { root, parts, hot, water } = built;
  scene.add(root);
  const focusMap: Record<string, Focus> = { ...FOCUS };
  if (opts.mode === 'equip' || opts.mode === 'tx' || opts.mode === 'ops' || opts.mode === 'sec') {
    if (opts.mode === 'equip') {
    // Encuadre automático desde la esfera envolvente; piso que recibe sombra suave (oclusión de contacto).
    const sph = new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere());
    const c = sph.center.toArray() as [number, number, number];
    const d = (sph.radius / Math.sin(THREE.MathUtils.degToRad(16))) * 0.82;
    focusMap.fit = { t: c, d, az: 32, pol: 66 };
    // Encuadre del desarme: esfera envolvente con las piezas en su posición separada.
    parts.forEach((p) => { p.g.position.copy(p.ex); p.kids.forEach((k) => k.o.position.copy(k.base).add(k.ex)); });
    root.updateMatrixWorld(true);
    const sx = new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere());
    parts.forEach((p) => { p.g.position.set(0, 0, 0); p.kids.forEach((k) => k.o.position.copy(k.base)); });
    root.updateMatrixWorld(true);
    focusMap.desarme = { t: sx.center.toArray() as [number, number, number], d: (sx.radius / Math.sin(THREE.MathUtils.degToRad(16))) * 0.85, az: 32, pol: 64 };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.16 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = sph.center.y - sph.radius * 0.95; floor.receiveShadow = true; scene.add(floor);
    }
    sun.position.set(-3, 14, 5);
    const sb = opts.mode === 'equip' ? 6 : 8;
    Object.assign(sun.shadow.camera, { left: -sb, right: sb, top: sb, bottom: -sb });
    scene.environmentIntensity = opts.mode === 'equip' ? 0.8 : 0.5;
  }
  const pickables: THREE.Object3D[] = [];
  root.traverse((o) => { if (((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite) && !o.userData.nopick) pickables.push(o); });

  const controls = new OrbitControls(camera, cv);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.25; controls.maxPolarAngle = opts.mode === 'equip' ? 1.75 : 1.38;
  controls.minDistance = opts.mode === 'equip' ? 2 : opts.mode === 'hero' ? 2.5 : 5; controls.maxDistance = opts.mode === 'equip' ? 30 : 60;
  controls.enablePan = false; controls.enableZoom = false;
  controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.55;
  cv.style.touchAction = 'pan-y';

  const steps = opts.steps ?? [];
  const pickOk = (id: string) => opts.mode === 'hero' || opts.mode === 'equip' || steps.includes(id);
  const pickCbs: ((id: string) => void)[] = [];
  const hoverCbs: ((id: string) => void)[] = [];
  let hovered = '', hoverStep = '';
  let active = opts.mode === 'hero' ? 'hero' : opts.mode === 'tx' || opts.mode === 'ops' || opts.mode === 'sec' ? opts.mode : opts.mode === 'equip' ? 'fit' : (steps[0] ?? 'pozo');
  let exploded = 0, explodeTo = 0, spin = 0;
  let fly: { t0: number; dur: number; fp: THREE.Vector3; ft: THREE.Vector3; tp: THREE.Vector3; tt: THREE.Vector3 } | null = null;

  const camFor = (id: string) => {
    const f = focusMap[id] ?? focusMap.pozo;
    const t = new THREE.Vector3(...f.t);
    const k = host.clientWidth < 700 ? (opts.mode === 'recorrido' ? 1.45 : opts.mode === 'equip' ? 1.15 : opts.mode === 'sec' ? 0.82 : 1.05) : 1;
    const p = new THREE.Vector3().setFromSphericalCoords(f.d * k, THREE.MathUtils.degToRad(f.pol), THREE.MathUtils.degToRad(f.az)).add(t);
    return { p, t };
  };
  const flyTo = (p: THREE.Vector3, t: THREE.Vector3, instant = false) => {
    if (instant || reduce) { camera.position.copy(p); controls.target.copy(t); controls.update(); fly = null; return; }
    const dd = camera.position.distanceTo(p) + controls.target.distanceTo(t);
    fly = { t0: performance.now(), dur: THREE.MathUtils.clamp(800 + dd * 28, 950, 1700), fp: camera.position.clone(), ft: controls.target.clone(), tp: p, tt: t };
  };
  const focus = (id: string, instant = false) => {
    if (id !== 'desarme') active = id;
    const { p, t } = camFor(id);
    flyTo(p, t, instant);
  };
  const stopIdle = () => { controls.autoRotate = false; };
  controls.addEventListener('start', () => { stopIdle(); fly = null; });

  const zoom = (k: number) => {
    fly = null;
    const off = camera.position.clone().sub(controls.target);
    const d = THREE.MathUtils.clamp(off.length() * k, controls.minDistance, controls.maxDistance);
    camera.position.copy(controls.target).add(off.setLength(d));
  };
  cv.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); stopIdle(); zoom(e.deltaY > 0 ? 1.08 : 0.93); }, { passive: false });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const stepOf = (o0: THREE.Object3D) => { let o: THREE.Object3D | null = o0; while (o && !o.userData.step) o = o.parent; return o?.userData.step as string | undefined; };
  const pickHero = (hs: THREE.Intersection[]) => {
    const h0 = hs[0]; if (!h0) return undefined;
    const id0 = stepOf(h0.object);
    // El vidrio de la entubación y el agua no tapan lo que hay dentro: bomba, columna y sensor.
    if (h0.object.userData.see) for (const h of hs.slice(1)) { if (h.distance - h0.distance > 1.6) break; const i = stepOf(h.object); if (i && ['bomba', 'columna', 'nivel'].includes(i) && !h.object.userData.see) return i; }
    return id0 && id0 !== 'entorno' ? id0 : undefined;
  };
  const hit = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hs = ray.intersectObjects(pickables, false);
    if (opts.mode === 'hero') return pickHero(hs);
    for (const h of hs) { const id = stepOf(h.object); if (id && pickOk(id)) return id; }
    return undefined;
  };
  let down: [number, number] | null = null;
  cv.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) { down = null; return; }
    down = null;
    const id = hit(e);
    if (id) { stopIdle(); pickCbs.forEach((cb) => cb(id)); } else if (opts.mode === 'hero') pickCbs.forEach((cb) => cb(''));
  });
  cv.addEventListener('pointermove', (e) => { if (e.buttons) return; const id = hit(e) ?? ''; cv.style.cursor = id ? 'pointer' : 'grab'; if (id !== hovered) { hovered = id; hoverStep = id; run(); hoverCbs.forEach((cb) => cb(id)); } });
  cv.addEventListener('pointerleave', () => { if (hovered) { hovered = ''; hoverStep = ''; run(); hoverCbs.forEach((cb) => cb('')); } });

  const resize = () => {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const sx = w >= 900 ? (opts.shiftX ?? 0) : 0, sy = w < 900 ? (opts.shiftY ?? 0) : 0;
    if (sx || sy) camera.setViewOffset(w, h, -w * sx, h * sy, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(host);
  resize();
  focus(active, true);

  const highlight = new Set<string>();
  // Separar un componente en su lugar (hero): sube, sus piezas se abren, el resto se atenúa y la cámara lo encuadra.
  const ISO: Record<string, [number, number, number]> = {
    'capa-pasto': [3.5, 0.6, 5.5], 'capa-suelo': [3.5, 0, 5.5], 'capa-arcilla': [3.5, 0, 5.5], acuifero: [3.5, 0, 5.5], 'capa-roca': [3.5, 0, 5.5],
    pozo: [2.5, 9, 4.5], bomba: [2.5, 9.5, 4.5], columna: [2.5, 8.5, 4.5], nivel: [2.5, 9, 4.5],
    cabezal: [0, 3.2, 0], caudalimetro: [0, 3.2, 0], logger: [0, 3, 0], senal: [0, 2.2, 0], estanque: [0, 3.2, 0],
  };
  let isoStep = '';
  let savedCam: { p: THREE.Vector3; t: THREE.Vector3 } | null = null;
  const isoAmt = new Map<Part, number>(), dimAmt = new Map<Part, number>(), liftOf = new Map<Part, THREE.Vector3>(), mlists = new Map<Part, THREE.Material[]>(), prepared = new Set<Part>();
  let hotA = 1;
  const partsOf = (st: string) => [...parts.values()].filter((p) => p.g.userData.step === st);
  const lift = (p: Part) => { let v = liftOf.get(p); if (!v) { const a = ISO[p.g.userData.step as string]; v = new THREE.Vector3(...(a ?? [0, 3, 0])); liftOf.set(p, v); } return v; };
  const prep = (p: Part) => {
    if (prepared.has(p)) return; prepared.add(p);
    const c = new THREE.Vector3(); p.kids.forEach((k) => c.add(k.base)); if (p.kids.length) c.divideScalar(p.kids.length);
    const r = Math.max(0.6, new THREE.Box3().setFromObject(p.g).getBoundingSphere(new THREE.Sphere()).radius);
    p.kids.forEach((k) => { if (k.explicit) k.iso = k.ex.clone(); else { const d = k.base.clone().sub(c); k.iso = d.lengthSq() < 1e-4 ? new THREE.Vector3(0, 0.12 * r, 0) : d.setLength(Math.min(r * 0.45, 1.6)); } });
  };
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const place = (p: Part, a: number, eg: number) => {
    const ea = ease(a);
    p.g.position.copy(p.ex).multiplyScalar(eg).addScaledVector(lift(p), ea);
    p.kids.forEach((k) => { k.o.position.copy(k.base).addScaledVector(k.ex, eg); if (k.iso && ea) k.o.position.addScaledVector(k.iso, ea); });
  };
  const mlist = (p: Part) => { let l = mlists.get(p); if (!l) { const set = new Set<THREE.Material>(); p.g.traverse((o) => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m)) set.add(m); }); l = [...set]; mlists.set(p, l); } return l; };
  const setDim = (p: Part, d: number) => mlist(p).forEach((m) => {
    if (m.userData.o0 === undefined) { m.userData.o0 = m.opacity; m.userData.t0 = m.transparent; }
    const was = m.transparent, tr = d > 0 ? true : (m.userData.t0 as boolean);
    m.transparent = tr; m.opacity = (m.userData.o0 as number) * (1 - (p.g.userData.step === 'entorno' ? 0.94 : 0.8) * ease(d));
    if (was !== tr) m.needsUpdate = true;
  });
  const sphereOf = (st: string) => {
    const ps = partsOf(st), eg = ease(exploded);
    ps.forEach((p) => { prep(p); place(p, 1, eg); });
    scene.updateMatrixWorld(true);
    const b = new THREE.Box3(); ps.forEach((p) => b.expandByObject(p.g));
    ps.forEach((p) => place(p, isoAmt.get(p) ?? 0, eg));
    scene.updateMatrixWorld(true);
    return b.getBoundingSphere(new THREE.Sphere());
  };
  const frameIso = (st: string) => {
    const sp = sphereOf(st), mob = host.clientWidth < 700;
    // La tarjeta ocupa la franja inferior: el componente se encuadra en la parte alta libre.
    const free = mob ? 0.5 : 0.62;
    const vf = THREE.MathUtils.degToRad(camera.fov), vfe = 2 * Math.atan(Math.tan(vf / 2) * free), hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
    const d = THREE.MathUtils.clamp((sp.radius / Math.sin(Math.min(vfe, hf * 0.8) / 2)) * 1.12, controls.minDistance, controls.maxDistance);
    const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    sph.phi = THREE.MathUtils.clamp(sph.phi, 0.9, 1.22); sph.radius = d;
    const off = new THREE.Vector3().setFromSpherical(sph), dir = off.clone().negate().normalize();
    const up = new THREE.Vector3(0, 1, 0).sub(dir.clone().multiplyScalar(dir.y)).normalize();
    const hh = d * Math.tan(vf / 2);
    const t = sp.center.clone().addScaledVector(up, -hh * (1 - free));
    flyTo(off.add(t), t);
  };
  const wn = waterNormal();
  let visible = true, raf = 0, last = performance.now();
  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (fly) {
      const u = Math.min(1, (now - fly.t0) / fly.dur), k = u * u * u * (u * (u * 6 - 15) + 10);
      camera.position.lerpVectors(fly.fp, fly.tp, k); controls.target.lerpVectors(fly.ft, fly.tt, k);
      if (k >= 1) fly = null;
    }
    if (spin > 0) {
      const st = reduce ? spin : Math.min(spin, dt * Math.PI * 1.4);
      const off = camera.position.clone().sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), st);
      camera.position.copy(controls.target).add(off); spin -= st;
    }
    controls.update();
    let dirty = false;
    if (exploded !== explodeTo) { exploded += Math.sign(explodeTo - exploded) * Math.min(Math.abs(explodeTo - exploded), reduce ? 1 : dt * 1.4); dirty = true; }
    if (opts.mode === 'hero') {
      parts.forEach((p) => {
        const mine = isoStep !== '' && p.g.userData.step === isoStep;
        const want = mine ? 1 : 0; let a = isoAmt.get(p) ?? 0;
        if (a !== want) { a += Math.sign(want - a) * Math.min(Math.abs(want - a), reduce ? 1 : dt * 1.7); isoAmt.set(p, a); dirty = true; }
        const wd = isoStep !== '' && !mine ? 1 : 0; let d = dimAmt.get(p) ?? 0;
        if (d !== wd) { d += Math.sign(wd - d) * Math.min(Math.abs(wd - d), reduce ? 1 : dt * 2.4); dimAmt.set(p, d); setDim(p, d); }
      });
      const wh = isoStep ? 0 : 1;
      if (hotA !== wh) { hotA += Math.sign(wh - hotA) * Math.min(Math.abs(wh - hotA), dt * 3); hot.forEach((s) => { (s.material as THREE.SpriteMaterial).opacity = hotA; s.visible = hotA > 0.02; }); }
    }
    if (dirty) { const eg = ease(exploded); parts.forEach((p) => place(p, isoAmt.get(p) ?? 0, eg)); }
    if (!reduce && water.length) { wn.offset.x += dt * 0.03; wn.offset.y += dt * 0.017; }
    const pulse = 0.16 + 0.14 * Math.sin(now / 260);
    parts.forEach((p) => { const stp = p.g.userData.step as string; const on = highlight.has(p.id) || highlight.has(stp); const hv = !on && hoverStep !== '' && hoverStep === stp; p.mats.forEach((m) => { if (m.userData.e0 === undefined) { m.userData.e0 = m.emissive.getHex(); m.userData.i0 = m.emissiveIntensity; } if (on) { m.emissive.setHex(COL.accent); m.emissiveIntensity = reduce ? 0.2 : pulse; } else if (hv) { m.emissive.setHex(COL.accent); m.emissiveIntensity = 0.22; } else { m.emissive.setHex(m.userData.e0); m.emissiveIntensity = m.userData.i0; } }); });
    built.tick?.(now);
    hot.forEach((s, i) => { const k = 0.75 + 0.12 * Math.sin(now / 300 + i); s.scale.set(k, k, 1); });
    renderer.render(scene, camera);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const onScreen = () => { const r = host.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight; };
  const run = () => { if (!visible && onScreen()) visible = true; if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) run(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } }).observe(host);
  document.addEventListener('visibilitychange', run);
  run();

  return {
    canvas: cv,
    focus: (id: string, instant = false) => { focus(id, instant); run(); },
    setHighlight: (ids: string[]) => { highlight.clear(); ids.forEach((i) => highlight.add(i)); run(); },
    setExploded: (on: boolean) => {
      explodeTo = on ? 1 : 0;
      if (opts.mode === 'recorrido' || opts.mode === 'equip') { if (on) focus('desarme'); else focus(active === 'desarme' ? (steps[0] ?? 'fit') : active); }
      run();
    },
    isExploded: () => explodeTo === 1,
    set: (k: string, v: string) => { built.set?.(k, v); run(); },
    onHover: (cb: (id: string) => void) => hoverCbs.push(cb),
    show: (id: string, on: boolean) => { const p = parts.get(id); if (p) p.g.visible = on; },
    /** Media vuelta de cámara alrededor del objetivo (Girar vista). */
    turn: () => { stopIdle(); fly = null; spin = Math.PI; run(); },
    reset: () => { controls.autoRotate = !reduce; focus(active); },
    zoom: (k: number) => { stopIdle(); zoom(k); },
    onPick: (cb: (id: string) => void) => pickCbs.push(cb),
    /** Verdadero cuando la separación (o el reensamblado) y la cámara terminaron de animarse. */
    settled: () => { if (fly) return false; for (const p of parts.values()) { const w = isoStep !== '' && p.g.userData.step === isoStep ? 1 : 0; if ((isoAmt.get(p) ?? 0) !== w) return false; } return true; },
    isolate: (st: string) => {
      if (opts.mode !== 'hero') return;
      const was = isoStep;
      if (st === was) return;
      if (st && !was) savedCam = { p: camera.position.clone(), t: controls.target.clone() };
      isoStep = st; highlight.clear();
      if (st) { stopIdle(); highlight.add(st); frameIso(st); }
      else if (savedCam) { flyTo(savedCam.p, savedCam.t); savedCam = null; }
      run();
    },
    /** Posición en pantalla (px de la ventana) del centro de un componente: sirve para pruebas. */
    screenOf: (st: string) => {
      scene.updateMatrixWorld(true);
      const r = cv.getBoundingClientRect(), c: [number, number, number, number][] = [];
      partsOf(st).forEach((p) => p.g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { const bb = new THREE.Box3().setFromObject(o), v = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()).length(); const q = v.clone().project(camera); for (const dx of [0, -0.02, 0.02, -0.035, 0.035]) c.push([q.x + dx, q.y, sz - Math.abs(dx), 0]); } }));
      c.sort((a, b) => b[2] - a[2]);
      for (const [x, y] of c) {
        ndc.set(x, y); ray.setFromCamera(ndc, camera);
        if (pickHero(ray.intersectObjects(pickables, false)) === st) return [r.left + ((x + 1) / 2) * r.width, r.top + ((1 - y) / 2) * r.height] as [number, number];
      }
      for (let j = 0; j < 36; j++) for (let i = 0; i < 48; i++) {
        const x = -0.9 + (i / 47) * 1.8, y = -0.9 + (j / 35) * 1.8; ndc.set(x, y); ray.setFromCamera(ndc, camera);
        if (pickHero(ray.intersectObjects(pickables, false)) === st) return [r.left + ((x + 1) / 2) * r.width, r.top + ((1 - y) / 2) * r.height] as [number, number];
      }
      return [r.left + r.width / 2, r.top + r.height / 2] as [number, number];
    },
    firstFrame: () => new Promise<void>((res) => requestAnimationFrame(() => requestAnimationFrame(() => res()))),
  };
}
export type Viewer = ReturnType<typeof createViewer>;
