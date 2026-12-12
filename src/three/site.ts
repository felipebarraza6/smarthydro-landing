import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/** Paleta 3D: mismos tonos que styles/tokens.css y lib/material.ts. */
export const COL = {
  navy: 0x203562, deep: 0x16264a, night: 0x0f1b33, accent: 0xcccf07, mist: 0xd5deee,
  steel: 0xb3c0d6, steelD: 0x8e9bb3, white: 0xeef2f8, concrete: 0xc5d0e3,
  grass: 0x86b294, grassD: 0x6d8f78, water: 0x3fa7d6, waterL: 0x6fd0f4,
  soil: 0x8a6a4c, clay: 0xc4a77c, gravel: 0x8f9a9c, rock: 0x5f6879, ok: 0x2f9e57,
};

type Focus = { t: [number, number, number]; d: number; az: number; pol: number };
export type ViewerOpts = { mode: 'recorrido' | 'hero'; steps?: string[]; shiftX?: number; shiftY?: number };
type Part = { id: string; g: THREE.Group; ex: THREE.Vector3; mats: THREE.MeshStandardMaterial[]; kids: { o: THREE.Object3D; base: THREE.Vector3; ex: THREE.Vector3 }[] };

const FOCUS: Record<string, Focus> = {
  pozo: { t: [-0.3, -1.2, 0], d: 39, az: 38, pol: 64 },
  acuifero: { t: [3.2, -6.2, 0.6], d: 17, az: 34, pol: 74 },
  bomba: { t: [3.2, -7.0, 0.3], d: 9, az: 28, pol: 80 },
  nivel: { t: [3.4, -5.9, 0.3], d: 9, az: 38, pol: 76 },
  columna: { t: [3.2, -3.2, 0.3], d: 17, az: 32, pol: 80 },
  cabezal: { t: [3.2, 0.5, -0.3], d: 8.5, az: 40, pol: 58 },
  caudalimetro: { t: [1.2, 1, 0], d: 9.5, az: 24, pol: 62 },
  logger: { t: [0.2, 2.0, -2.2], d: 12, az: 52, pol: 70 },
  senal: { t: [-1.8, 2.2, -1.6], d: 24, az: 30, pol: 62 },
  hero: { t: [0, -1.6, 0], d: 33, az: 38, pol: 60 },
  desarme: { t: [0, -0.5, 0], d: 44, az: 36, pol: 64 },
};

function mat(color: number, o: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...o });
}
function label(text: string, bg = '#16264a', fg = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const x = c.getContext('2d')!;
  x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, 248, 88, 44); x.fill();
  x.strokeStyle = '#cccf07'; x.lineWidth = 4; x.stroke();
  x.fillStyle = fg; x.font = '700 44px Lato, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(1.9, 0.71, 1); s.renderOrder = 10;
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

/** Modelo compartido del punto de captación (recorrido y hero). Unidades aproximadas en metros, y hacia arriba. */
export function buildSite(hero: boolean) {
  const root = new THREE.Group();
  const parts = new Map<string, Part>();
  const part = (id: string, ex: [number, number, number], step = id) => {
    const g = new THREE.Group(); g.userData.step = step; root.add(g);
    const p: Part = { id, g, ex: new THREE.Vector3(...ex), mats: [], kids: [] }; parts.set(id, p); return p;
  };
  const mesh = (p: Part, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ex?: [number, number, number]) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.g.add(o);
    if (m instanceof THREE.MeshStandardMaterial && !p.mats.includes(m)) p.mats.push(m);
    if (ex) p.kids.push({ o, base: o.position.clone(), ex: new THREE.Vector3(...ex) });
    return o;
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const cyl = (r: number, h: number, s = 28, open = false) => new THREE.CylinderGeometry(r, r, h, s, 1, open);

  // Suelo en capas con corte en el cuadrante frontal derecho (x > 1.5, z > 0).
  const CX = 1.5;
  const layers: [string, number, number, number, number][] = [
    ['capa-pasto', 0, -0.3, COL.grass, 1.3], ['capa-suelo', -0.3, -2.3, COL.soil, 0.9], ['capa-arcilla', -2.3, -4.7, COL.clay, 0.5], ['capa-grava', -4.7, -7.8, COL.gravel, 0],
  ];
  for (const [id, top, bot, color, lift] of layers) {
    const p = parts.get(id) ?? part(id, [0, lift, 0], id === 'capa-grava' ? 'acuifero' : id);
    const h = top - bot, y = (top + bot) / 2, m = mat(color, { roughness: 0.95 });
    mesh(p, box(12, h, 4), m, 0, y, -2);
    mesh(p, box(6 + CX, h, 4), m, (-6 + CX) / 2, y, 2);
  }
  const rock = part('capa-roca', [0, -0.5, 0]);
  mesh(rock, box(12, 1.4, 8), mat(COL.rock, { roughness: 0.9 }), 0, -8.5, 0);
  // Agua del acuífero vista en las caras del corte.
  const aq = part('acuifero', [0, 0, 0]);
  const wm = mat(COL.water, { transparent: true, opacity: 0.42, roughness: 0.15, depthWrite: false });
  mesh(aq, box(6 - CX, 2.4, 0.04), wm, (6 + CX) / 2, -6.6, 0.03);
  mesh(aq, box(0.04, 2.4, 4), wm, CX + 0.03, -6.6, 2);
  const table = mesh(aq, box(6 - CX, 0.03, 4), mat(COL.waterL, { transparent: true, opacity: 0.55, depthWrite: false }), (6 + CX) / 2, -5.4, 2);
  table.castShadow = false;

  // Captación: entubación translúcida, rejilla y agua interior.
  const P = 3.2;
  const pozo = part('pozo', [0, 0, 0]);
  const casing = mesh(pozo, cyl(0.42, 8.1, 40, true), mat(COL.steel, { transparent: true, opacity: 0.3, side: THREE.DoubleSide, metalness: 0.4, roughness: 0.35, depthWrite: false }), P, -3.75, 0);
  casing.castShadow = false;
  mesh(pozo, cyl(0.43, 1.9, 40, true), mat(COL.steelD, { wireframe: true }), P, -6.75, 0);
  const water = mesh(aq, cyl(0.39, 2.4, 32), new THREE.MeshPhysicalMaterial({ color: COL.water, transparent: true, opacity: 0.5, roughness: 0.08, metalness: 0, clearcoat: 1, depthWrite: false }), P, -6.6, 0);
  water.castShadow = false;

  const bomba = part('bomba', [0, 0, 3.2]);
  mesh(bomba, cyl(0.2, 1.0, 24), mat(COL.navy, { metalness: 0.5, roughness: 0.35 }), P, -6.7, 0, [0, 0.35, 0]);
  mesh(bomba, cyl(0.19, 0.55, 24), mat(COL.steel, { metalness: 0.6, roughness: 0.3 }), P, -7.45, 0, [0, -0.35, 0]);
  const col = part('columna', [0, 0, 2.2]);
  mesh(col, cyl(0.085, 7.1, 16), mat(COL.steelD, { metalness: 0.6, roughness: 0.3 }), P, -2.65, 0);
  const niv = part('nivel', [1.2, 0, 2.6]);
  mesh(niv, cyl(0.07, 0.36, 16), mat(COL.accent, { roughness: 0.4 }), P + 0.27, -6.4, 0.12);
  mesh(niv, cyl(0.012, 6.6, 6), mat(COL.night), P + 0.27, -2.9, 0.12);
  mesh(niv, new THREE.TorusGeometry(0.39, 0.02, 8, 40).rotateX(Math.PI / 2), mat(COL.waterL, { emissive: COL.water, emissiveIntensity: 0.4 }), P, -5.4, 0);

  const cab = part('cabezal', [0, 1.6, 0]);
  mesh(cab, box(1.7, 0.25, 1.7), mat(COL.concrete, { roughness: 0.9 }), P, 0.12, -0.35, [0, -0.3, 0]);
  mesh(cab, cyl(0.58, 0.14, 32), mat(COL.steel, { metalness: 0.6, roughness: 0.3 }), P, 0.33, 0, [0, 0.2, 0]);
  mesh(cab, cyl(0.12, 0.6, 16), mat(COL.steelD, { metalness: 0.6, roughness: 0.3 }), P, 0.7, 0, [0, 0.5, 0]);
  mesh(cab, new THREE.SphereGeometry(0.14, 16, 12), mat(COL.steelD, { metalness: 0.6, roughness: 0.3 }), P, 1.0, 0, [0, 0.5, 0]);

  const cau = part('caudalimetro', [-0.6, 2.4, 0.8]);
  const pipeM = mat(COL.steelD, { metalness: 0.6, roughness: 0.3 });
  mesh(cau, cyl(0.1, 2.0, 16).rotateZ(Math.PI / 2), pipeM, P - 1.1, 1.0, 0, [0.4, 0, 0]);
  mesh(cau, cyl(0.1, 3.2, 16).rotateZ(Math.PI / 2), pipeM, -0.9, 1.0, 0, [-0.4, 0, 0]);
  mesh(cau, cyl(0.27, 0.7, 28).rotateZ(Math.PI / 2), mat(COL.navy, { metalness: 0.4, roughness: 0.35 }), 1.3, 1.0, 0);
  mesh(cau, cyl(0.36, 0.08, 28).rotateZ(Math.PI / 2), mat(COL.steel, { metalness: 0.6, roughness: 0.3 }), 0.92, 1.0, 0, [-0.45, 0, 0]);
  mesh(cau, cyl(0.36, 0.08, 28).rotateZ(Math.PI / 2), mat(COL.steel, { metalness: 0.6, roughness: 0.3 }), 1.68, 1.0, 0, [0.45, 0, 0]);
  mesh(cau, box(0.42, 0.24, 0.34), mat(COL.white, { roughness: 0.5 }), 1.3, 1.38, 0, [0, 0.55, 0]);
  mesh(cau, box(0.3, 0.02, 0.2), mat(COL.night, { emissive: COL.accent, emissiveIntensity: 0.55 }), 1.3, 1.51, 0, [0, 0.55, 0]);
  mesh(cau, cyl(0.1, 0.9, 16), pipeM, -2.5, 0.55, 0, [-0.4, 0, 0]);

  const log = part('logger', [-1.5, 1.2, -0.8]);
  mesh(log, cyl(0.06, 3.0, 12), mat(COL.steelD, { metalness: 0.5 }), 0.2, 1.5, -2.4);
  mesh(log, box(0.75, 0.95, 0.34), mat(COL.white, { roughness: 0.45 }), 0.2, 1.45, -2.18, [0, 0, 0.25]);
  mesh(log, box(0.6, 0.78, 0.03), mat(COL.mist, { roughness: 0.4 }), 0.2, 1.45, -1.99, [0, 0, 0.7]);
  mesh(log, box(0.24, 0.24, 0.01), mat(COL.night), 0.2, 1.33, -1.97, [0, 0, 0.72]);
  mesh(log, new THREE.SphereGeometry(0.04, 10, 8), mat(COL.ok, { emissive: COL.ok, emissiveIntensity: 1.2 }), 0.44, 1.75, -1.98, [0, 0, 0.72]);
  mesh(log, box(1.15, 0.05, 0.78).rotateX(-0.55), mat(COL.navy, { metalness: 0.6, roughness: 0.25 }), 0.2, 3.08, -2.4, [0, 0.6, 0]);
  mesh(log, cyl(0.02, 0.9, 6), mat(COL.night), 0.55, 3.5, -2.55, [0, 0.9, 0]);

  const sen = part('senal', [0, 1.2, 0]);
  const ik = new THREE.Vector3(-3.6, 3.7, -2.8), dga = new THREE.Vector3(-6.0, 2.9, -1.4);
  for (let i = 0; i < 3; i++) mesh(sen, box(1.0, 0.3, 1.0), mat(COL.navy, { metalness: 0.3, roughness: 0.4 }), ik.x, ik.y - 0.36 * i, ik.z);
  mesh(sen, box(1.02, 0.03, 1.02), mat(COL.accent, { emissive: COL.accent, emissiveIntensity: 0.8 }), ik.x, ik.y + 0.165, ik.z);
  const lk = label('Ikolu'); lk.position.set(ik.x, ik.y + 0.85, ik.z); sen.g.add(lk);
  mesh(sen, box(0.7, 0.9, 0.12), mat(COL.white, { roughness: 0.5 }), dga.x, dga.y, dga.z);
  const ld = label('DGA', '#ffffff', '#16264a'); ld.position.set(dga.x, dga.y + 0.85, dga.z); sen.g.add(ld);
  const arc = (a: THREE.Vector3, b: THREE.Vector3, lift: number) => {
    const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += lift;
    const pts = new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(40);
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: COL.accent, dashSize: 0.22, gapSize: 0.18 }));
    l.computeLineDistances(); sen.g.add(l); return l;
  };
  const lines = [arc(new THREE.Vector3(0.55, 3.95, -2.55), ik.clone().add(new THREE.Vector3(0.5, 0, 0)), 1.4), arc(ik.clone().add(new THREE.Vector3(-0.5, -0.4, 0)), dga.clone().add(new THREE.Vector3(0.3, 0.3, 0)), 0.8)];

  // Estanque de acumulación (estático).
  const tq = part('estanque', [-0.8, 0.9, 0.6]);
  mesh(tq, cyl(1.0, 1.4, 36), mat(COL.white, { roughness: 0.5 }), -3.6, 0.7, 1.0);
  const tw = mesh(tq, cyl(0.93, 0.04, 36), mat(COL.water, { roughness: 0.1, emissive: COL.water, emissiveIntensity: 0.15 }), -3.6, 1.35, 1.0); tw.castShadow = false;

  const hot: THREE.Sprite[] = [];
  if (hero) {
    const ex = part('entorno', [0, 1.3, 0]);
    const mtn = mat(COL.steelD, { roughness: 0.9, flatShading: true });
    const snow = mat(COL.white, { roughness: 0.8, flatShading: true });
    for (const [x, z, r, h] of [[-4.2, -3.0, 1.6, 3.2], [-2.0, -3.3, 1.2, 2.4], [4.6, -3.0, 1.3, 2.6]] as const) {
      mesh(ex, new THREE.ConeGeometry(r, h, 6), mtn, x, h / 2, z);
      mesh(ex, new THREE.ConeGeometry(r * 0.34, h * 0.34, 6), snow, x, h - h * 0.17 + 0.01, z);
    }
    const leaf = mat(COL.grassD, { roughness: 0.85, flatShading: true }), trunk = mat(COL.soil);
    for (const [x, z, s] of [[-5.2, 2.8, 1], [-4.6, 3.4, 0.8], [-5.4, -0.6, 0.9], [5.3, -1.0, 0.85], [-1.6, 3.3, 0.75]] as const) {
      mesh(ex, cyl(0.08 * s, 0.5 * s, 8), trunk, x, 0.25 * s, z);
      mesh(ex, new THREE.ConeGeometry(0.5 * s, 1.4 * s, 8), leaf, x, 1.15 * s, z);
    }
    for (const [id, pos] of [['pozo', [P, 1.5, 0]], ['caudalimetro', [1.3, 1.9, 0]], ['logger', [0.2, 2.25, -1.9]]] as const) {
      const s = ringSprite(); s.position.set(pos[0], pos[1], pos[2]); s.userData.step = id; root.add(s); hot.push(s);
    }
  }
  return { root, parts, lines, hot };
}

export function createViewer(host: HTMLElement, opts: ViewerOpts) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const cv = renderer.domElement; cv.className = 'v3d__canvas';
  cv.setAttribute('aria-hidden', 'true');
  host.appendChild(cv);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xe6eeff, 0x2a3550, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(-9, 16, 11); sun.castShadow = true;
  const sm = window.innerWidth < 700 ? 1024 : 2048;
  sun.shadow.mapSize.set(sm, sm); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9fc3ff, 0.5); fill.position.set(10, 4, 8); scene.add(fill);

  const { root, parts, lines, hot } = buildSite(opts.mode === 'hero');
  scene.add(root);
  const pickables: THREE.Object3D[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite) pickables.push(o); });

  const controls = new OrbitControls(camera, cv);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.25; controls.maxPolarAngle = 1.38;
  controls.minDistance = 5; controls.maxDistance = 60;
  controls.enablePan = false; controls.enableZoom = false;
  controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.55;
  cv.style.touchAction = 'pan-y';

  const steps = opts.steps ?? [];
  const pickCbs: ((id: string) => void)[] = [];
  let active = opts.mode === 'hero' ? 'hero' : (steps[0] ?? 'pozo');
  let exploded = 0, explodeTo = 0;
  let fly: { t0: number; dur: number; fp: THREE.Vector3; ft: THREE.Vector3; tp: THREE.Vector3; tt: THREE.Vector3 } | null = null;

  const camFor = (id: string) => {
    const f = FOCUS[id] ?? FOCUS.pozo;
    const t = new THREE.Vector3(...f.t);
    const p = new THREE.Vector3().setFromSphericalCoords(f.d * (host.clientWidth < 700 ? (opts.mode === 'hero' ? 1.05 : 1.45) : 1), THREE.MathUtils.degToRad(f.pol), THREE.MathUtils.degToRad(f.az)).add(t);
    return { p, t };
  };
  const focus = (id: string, instant = false) => {
    if (id !== 'desarme') active = id;
    const { p, t } = camFor(id);
    if (instant || reduce) { camera.position.copy(p); controls.target.copy(t); controls.update(); fly = null; return; }
    fly = { t0: performance.now(), dur: 1200, fp: camera.position.clone(), ft: controls.target.clone(), tp: p, tt: t };
  };
  const stopIdle = () => { controls.autoRotate = false; };
  controls.addEventListener('start', () => { stopIdle(); fly = null; });

  // Zoom con pellizco del trackpad (ctrl + rueda) sin secuestrar el scroll de la página.
  cv.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); stopIdle(); zoom(e.deltaY > 0 ? 1.08 : 0.93); }, { passive: false });
  const zoom = (k: number) => {
    fly = null;
    const off = camera.position.clone().sub(controls.target);
    const d = THREE.MathUtils.clamp(off.length() * k, controls.minDistance, controls.maxDistance);
    camera.position.copy(controls.target).add(off.setLength(d));
  };

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down: [number, number] | null = null;
  cv.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) { down = null; return; }
    down = null;
    const r = cv.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const h of ray.intersectObjects(pickables, false)) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.step) o = o.parent;
      const id = o?.userData.step as string | undefined;
      if (id && (opts.mode === 'hero' || steps.includes(id))) { stopIdle(); pickCbs.forEach((cb) => cb(id)); return; }
    }
  });
  cv.addEventListener('pointermove', (e) => {
    if (e.buttons) return;
    const r = cv.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(pickables, false).find((x) => { let o: THREE.Object3D | null = x.object; while (o && !o.userData.step) o = o.parent; const id = o?.userData.step; return id && (opts.mode === 'hero' ? ['pozo', 'caudalimetro', 'logger'].includes(id) : steps.includes(id)); });
    cv.style.cursor = h ? 'pointer' : 'grab';
  });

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
  const setHighlight = (ids: string[]) => { highlight.clear(); ids.forEach((i) => highlight.add(i)); };
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let visible = true, raf = 0, last = performance.now();
  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (fly) {
      const k = ease(Math.min(1, (now - fly.t0) / fly.dur));
      camera.position.lerpVectors(fly.fp, fly.tp, k); controls.target.lerpVectors(fly.ft, fly.tt, k);
      if (k >= 1) fly = null;
    }
    controls.update();
    if (exploded !== explodeTo) {
      exploded += Math.sign(explodeTo - exploded) * Math.min(Math.abs(explodeTo - exploded), reduce ? 1 : dt * 1.4);
      const e = ease(exploded);
      parts.forEach((p) => { p.g.position.copy(p.ex).multiplyScalar(e); p.kids.forEach((k) => k.o.position.copy(k.base).addScaledVector(k.ex, e)); });
    }
    const pulse = 0.16 + 0.14 * Math.sin(now / 260);
    parts.forEach((p) => { const on = highlight.has(p.id); p.mats.forEach((m) => { if (m.userData.e0 === undefined) { m.userData.e0 = m.emissive.getHex(); m.userData.i0 = m.emissiveIntensity; } if (on) { m.emissive.setHex(COL.accent); m.emissiveIntensity = reduce ? 0.2 : pulse; } else { m.emissive.setHex(m.userData.e0); m.emissiveIntensity = m.userData.i0; } }); });
    hot.forEach((s, i) => { const k = 0.75 + 0.12 * Math.sin(now / 300 + i); s.scale.set(k, k, 1); });
    renderer.render(scene, camera);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const run = () => { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) run(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } }).observe(host);
  document.addEventListener('visibilitychange', run);
  run();

  return {
    canvas: cv,
    focus,
    setHighlight,
    setExploded: (on: boolean) => { explodeTo = on ? 1 : 0; if (on && opts.mode !== 'hero') focus('desarme'); else if (!on && opts.mode !== 'hero') focus(active === 'desarme' ? (steps[0] ?? 'pozo') : active); run(); },
    isExploded: () => explodeTo === 1,
    show: (id: string, on: boolean) => { const p = parts.get(id); if (p) p.g.visible = on; },
    reset: () => { controls.autoRotate = !reduce; focus(active); },
    zoom: (k: number) => { stopIdle(); zoom(k); },
    onPick: (cb: (id: string) => void) => pickCbs.push(cb),
    firstFrame: () => new Promise<void>((res) => requestAnimationFrame(() => requestAnimationFrame(() => res()))),
  };
}
export type Viewer = ReturnType<typeof createViewer>;
