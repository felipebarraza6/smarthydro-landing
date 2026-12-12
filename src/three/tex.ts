import * as THREE from 'three';

/**
 * Texturas procedurales en canvas: no se descarga ninguna imagen.
 * Cada textura se genera una vez (256 px o menos) y se comparte entre escenas.
 */
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const canvas = (s = 256) => { const c = document.createElement('canvas'); c.width = c.height = s; return [c, c.getContext('2d')!] as const; };
const toTex = (c: HTMLCanvasElement, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
const hsl = (h: number, s: number, l: number, a = 1) => 'hsla(' + h + ',' + s + '%,' + l + '%,' + a + ')';
const cache = new Map<string, THREE.Texture>();
const once = (k: string, f: () => THREE.Texture) => { let t = cache.get(k); if (!t) { t = f(); cache.set(k, t); } return t; };

export const grassTex = () => once('grass', () => {
  const [c, x] = canvas();
  x.fillStyle = '#4a8445'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9; i++) { const g = x.createRadialGradient(rnd() * 256, rnd() * 256, 0, rnd() * 256, rnd() * 256, 60 + rnd() * 60); g.addColorStop(0, hsl(95 + rnd() * 30, 45, 35 + rnd() * 15, 0.16)); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  for (let i = 0; i < 5000; i++) { x.fillStyle = hsl(90 + rnd() * 35, 40 + rnd() * 20, 28 + rnd() * 24, 0.55); const px = rnd() * 256, py = rnd() * 256; x.fillRect(px, py, 1, 2 + rnd() * 3); }
  return toTex(c);
});
export const soilTex = (base: string, hue: number) => once('soil' + base, () => {
  const [c, x] = canvas();
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  let y = 0;
  while (y < 256) { const h = 6 + rnd() * 26; x.fillStyle = hsl(hue, 25 + rnd() * 15, 30 + rnd() * 30, 0.22); x.fillRect(0, y, 256, h); y += h; }
  for (let i = 0; i < 4500; i++) { const l = rnd() < 0.5 ? 20 : 75; x.fillStyle = hsl(hue, 20, l, 0.25 + rnd() * 0.3); const r = rnd() * 1.6 + 0.3; x.beginPath(); x.arc(rnd() * 256, rnd() * 256, r, 0, 7); x.fill(); }
  return toTex(c);
});
export const rockTex = () => once('rock', () => {
  const [c, x] = canvas();
  x.fillStyle = '#5f6879'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) { x.fillStyle = hsl(220, 8 + rnd() * 10, rnd() < 0.5 ? 25 + rnd() * 15 : 60 + rnd() * 25, 0.55); const r = rnd() * 1.8 + 0.3; x.fillRect(rnd() * 256, rnd() * 256, r, r); }
  return toTex(c);
});
export const brushedTex = () => once('brushed', () => {
  const [c, x] = canvas();
  x.fillStyle = '#d3dae6'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,' + (0.03 + rnd() * 0.06) + ')' : 'rgba(30,40,60,' + (0.02 + rnd() * 0.05) + ')'; x.fillRect(0, rnd() * 256, 256, 0.6 + rnd()); }
  return toTex(c);
});
export const concreteTex = () => once('concrete', () => {
  const [c, x] = canvas();
  x.fillStyle = '#cfd5de'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) { x.fillStyle = hsl(215, 10, 55 + rnd() * 40, 0.3); x.fillRect(rnd() * 256, rnd() * 256, 1.2, 1.2); }
  for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(70,80,100,.35)'; x.beginPath(); x.arc(rnd() * 256, rnd() * 256, 0.6 + rnd() * 1.4, 0, 7); x.fill(); }
  for (let y = 64; y < 256; y += 64) { x.fillStyle = 'rgba(90,100,120,.18)'; x.fillRect(0, y, 256, 1.5); }
  return toTex(c);
});
export const paintTex = () => once('paint', () => {
  const [c, x] = canvas(128);
  x.fillStyle = '#f3f6fa'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2500; i++) { x.fillStyle = 'rgba(120,135,160,' + rnd() * 0.08 + ')'; x.fillRect(rnd() * 128, rnd() * 128, 1, 1); }
  return toTex(c);
});
export const solarTex = () => once('solar', () => {
  const [c, x] = canvas();
  x.fillStyle = '#c9d2e0'; x.fillRect(0, 0, 256, 256);
  const nx = 6, ny = 4, gw = 256 / nx, gh = 256 / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const g = x.createLinearGradient(i * gw, j * gh, (i + 1) * gw, (j + 1) * gh);
    g.addColorStop(0, '#2a4a8a'); g.addColorStop(0.5, '#16264a'); g.addColorStop(1, '#1e3a72');
    x.fillStyle = g; x.fillRect(i * gw + 2, j * gh + 2, gw - 4, gh - 4);
    x.fillStyle = 'rgba(200,210,230,.35)'; x.fillRect(i * gw + 2, j * gh + gh / 3, gw - 4, 1); x.fillRect(i * gw + 2, j * gh + (2 * gh) / 3, gw - 4, 1);
  }
  return toTex(c);
});
export const qrTex = () => once('qr', () => {
  const [c, x] = canvas(64);
  x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#0f1b33';
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) if (rnd() < 0.45) x.fillRect(8 + i * 4, 8 + j * 4, 4, 4);
  for (const [a, b] of [[6, 6], [42, 6], [6, 42]]) { x.fillRect(a, b, 16, 16); x.fillStyle = '#fff'; x.fillRect(a + 3, b + 3, 10, 10); x.fillStyle = '#0f1b33'; x.fillRect(a + 6, b + 6, 4, 4); }
  const t = toTex(c); t.magFilter = THREE.NearestFilter; return t;
});
/** Normal map del agua: suma de ondas, se desplaza en cada cuadro. */
export const waterNormal = () => once('waterN', () => {
  const s = 128, [c, x] = canvas(s), img = x.createImageData(s, s);
  const h = (u: number, v: number) => Math.sin(u * 6.283 * 2 + v * 3) * 0.5 + Math.sin(v * 6.283 * 3 - u * 2) * 0.35 + Math.sin((u + v) * 6.283 * 5) * 0.15;
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const u = i / s, v = j / s, e = 1 / s;
    const dx = (h(u + e, v) - h(u - e, v)) * 3, dy = (h(u, v + e) - h(u, v - e)) * 3;
    const n = new THREE.Vector3(-dx, -dy, 1).normalize(), k = (j * s + i) * 4;
    img.data[k] = (n.x * 0.5 + 0.5) * 255; img.data[k + 1] = (n.y * 0.5 + 0.5) * 255; img.data[k + 2] = (n.z * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return toTex(c, false);
});
const rep = (t: THREE.Texture, a: number, b: number) => { const n = t.clone(); n.repeat.set(a, b); n.needsUpdate = true; return n; };

/** Fábrica de materiales premium. Cada llamada devuelve un material nuevo (el resaltado no se contagia). */
export const M = {
  grass: (r = [3, 1]) => new THREE.MeshStandardMaterial({ map: rep(grassTex(), r[0], r[1]), bumpMap: rep(grassTex(), r[0], r[1]), bumpScale: 0.6, roughness: 0.95, envMapIntensity: 0.35 }),
  soil: (base: string, hue: number, r = [3, 1]) => new THREE.MeshStandardMaterial({ map: rep(soilTex(base, hue), r[0], r[1]), bumpMap: rep(soilTex(base, hue), r[0], r[1]), bumpScale: 0.8, roughness: 1 }),
  rock: (r = [3, 1]) => new THREE.MeshStandardMaterial({ map: rep(rockTex(), r[0], r[1]), bumpMap: rep(rockTex(), r[0], r[1]), bumpScale: 1, roughness: 0.92 }),
  metal: (color = 0xffffff, rough = 0.32) => new THREE.MeshStandardMaterial({ color, map: brushedTex(), roughnessMap: brushedTex(), metalness: 0.88, roughness: rough }),
  paint: (color = 0xffffff, rough = 0.42) => new THREE.MeshPhysicalMaterial({ color, map: paintTex(), roughness: rough, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.35 }),
  plastic: (color: number, rough = 0.5) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: 0.25 }),
  concrete: (r = [2, 1]) => new THREE.MeshStandardMaterial({ map: rep(concreteTex(), r[0], r[1]), roughness: 0.9 }),
  solar: () => new THREE.MeshPhysicalMaterial({ map: solarTex(), metalness: 0.35, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 }),
  water: (rich: boolean, opacity = 0.6) => {
    const n = waterNormal();
    return rich
      ? new THREE.MeshPhysicalMaterial({ color: 0x3fa7d6, transmission: 0.85, thickness: 0.6, ior: 1.33, roughness: 0.06, normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35), transparent: true, opacity: 0.9, depthWrite: false })
      : new THREE.MeshPhysicalMaterial({ color: 0x3fa7d6, roughness: 0.08, clearcoat: 1, normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35), transparent: true, opacity, depthWrite: false });
  },
  glass: (opacity = 0.3) => new THREE.MeshPhysicalMaterial({ color: 0xd5deee, roughness: 0.15, metalness: 0.3, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }),
  emissive: (color: number, glow: number, i = 0.8) => new THREE.MeshStandardMaterial({ color, emissive: glow, emissiveIntensity: i, roughness: 0.4 }),
  matte: (color: number, rough = 0.8) => new THREE.MeshStandardMaterial({ color, roughness: rough }),
};

/* ---------- v6.9: texturas de detalle ---------- */
/** Ruido fino en escala de grises: rugosidad y relieve sutil para pinturas y plásticos. */
export const noiseTex = () => once('noise', () => {
  const [c, x] = canvas(128);
  x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 5000; i++) { const v = 100 + rnd() * 80; x.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.35)'; x.fillRect(rnd() * 128, rnd() * 128, 1 + rnd(), 1 + rnd()); }
  return toTex(c, false);
});
/** Acero galvanizado: manchas de cristalización (spangle). */
export const galvTex = () => once('galv', () => {
  const [c, x] = canvas();
  x.fillStyle = '#c3cad4'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) { const px = rnd() * 256, py = rnd() * 256, r = 6 + rnd() * 18; x.fillStyle = hsl(214, 8 + rnd() * 8, 62 + rnd() * 22, 0.35); x.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + rnd() * 0.5; x.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } x.fill(); }
  for (let i = 0; i < 2500; i++) { x.fillStyle = 'rgba(40,50,70,' + rnd() * 0.08 + ')'; x.fillRect(rnd() * 256, rnd() * 256, 1, 1); }
  return toTex(c);
});
/** Chapa ondulada: franjas verticales para relieve (estanque). */
export const ribTex = () => once('rib', () => {
  const [c, x] = canvas(128);
  const g = x.createLinearGradient(0, 0, 16, 0);
  g.addColorStop(0, '#555'); g.addColorStop(0.5, '#ddd'); g.addColorStop(1, '#555');
  for (let i = 0; i < 128; i += 16) { x.fillStyle = g; x.save(); x.translate(i, 0); x.fillRect(0, 0, 16, 128); x.restore(); }
  return toTex(c, false);
});
/** Rejilla ranurada (alpha): ranuras horizontales del filtro del pozo. */
export const slotTex = () => once('slot', () => {
  const [c, x] = canvas(128);
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#000';
  for (let j = 0; j < 16; j++) for (let i = 0; i < 4; i++) x.fillRect(4 + i * 32 + (j % 2) * 16, 3 + j * 8, 22, 3);
  return toTex(c, false);
});
/** Pantalla LCD del convertidor: caudal y totalizado. */
export const lcdTex = (a = '12,7', u = 'L/s', b = '48.219 m³') => once('lcd' + a + b, () => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#0d1a2e'); g.addColorStop(1, '#142744');
  x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#cccf07'; x.font = '700 58px Lato, system-ui, sans-serif'; x.textBaseline = 'alphabetic'; x.fillText(a, 18, 72); const wa = x.measureText(a).width;
  x.font = '700 24px Lato, system-ui, sans-serif'; x.fillText(u, 30 + wa, 72);
  x.fillStyle = '#9fc3ff'; x.font = '600 22px Lato, system-ui, sans-serif'; x.fillText('Σ ' + b, 18, 110);
  x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(0, 0, 256, 40);
  return toTex(c);
});
/** Manómetro: esfera con escala y aguja. */
export const dialTex = () => once('dial', () => {
  const [c, x] = canvas(128);
  x.fillStyle = '#f6f8fb'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
  x.strokeStyle = '#16264a'; x.lineWidth = 2;
  for (let i = 0; i <= 20; i++) { const a = Math.PI * 0.75 + (i / 20) * Math.PI * 1.5, r1 = i % 5 ? 50 : 44; x.beginPath(); x.moveTo(64 + Math.cos(a) * r1, 64 + Math.sin(a) * r1); x.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); x.stroke(); }
  x.strokeStyle = '#a3322f'; x.lineWidth = 3; x.beginPath(); x.arc(64, 64, 53, Math.PI * 1.95, Math.PI * 2.25); x.stroke();
  x.strokeStyle = '#0f1b33'; x.lineWidth = 4; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(-0.6) * 40, 64 + Math.sin(-0.6) * 40); x.stroke();
  x.fillStyle = '#0f1b33'; x.beginPath(); x.arc(64, 64, 6, 0, 7); x.fill();
  x.font = '700 13px Lato, system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('bar', 64, 96);
  return toTex(c);
});
/** Frente de servidor Ikolu: bahías con LED. */
export const rackTex = () => once('rack', () => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d')!;
  x.fillStyle = '#1b2d55'; x.fillRect(0, 0, 256, 96);
  for (let i = 0; i < 12; i++) { x.fillStyle = '#16264a'; x.fillRect(10 + i * 20, 14, 14, 50); x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(10 + i * 20, 14, 14, 3); }
  for (let i = 0; i < 6; i++) { x.fillStyle = i % 3 ? '#2f9e57' : '#cccf07'; x.beginPath(); x.arc(18 + i * 40, 78, 3.2, 0, 7); x.fill(); }
  return toTex(c);
});
/** Circuito impreso: pistas, pads y serigrafía. */
export const pcbTex = () => once('pcb', () => {
  const [c, x] = canvas();
  x.fillStyle = '#1f5a45'; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = 'rgba(190,220,170,.35)'; x.lineWidth = 2;
  for (let i = 0; i < 40; i++) { let px = rnd() * 256, py = rnd() * 256; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 3; k++) { if (rnd() < 0.5) px += (rnd() - 0.5) * 120; else py += (rnd() - 0.5) * 120; x.lineTo(px, py); } x.stroke(); }
  x.fillStyle = '#d9c27a'; for (let i = 0; i < 90; i++) x.fillRect(rnd() * 252, rnd() * 252, 4, 4);
  x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '10px sans-serif'; for (let i = 0; i < 10; i++) x.fillText('R' + i, rnd() * 230, rnd() * 250);
  return toTex(c);
});
/** Sombra de contacto: degradado radial para apoyar objetos en el suelo. */
export const blobTex = () => once('blob', () => {
  const [c, x] = canvas(128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(0.55, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return toTex(c, false);
});
/** Celdas solares monocristalinas: 6 x 10 con busbars. */
export const solar2Tex = () => once('solar2', () => {
  const c = document.createElement('canvas'); c.width = 384; c.height = 256; const x = c.getContext('2d')!;
  x.fillStyle = '#d8dee8'; x.fillRect(0, 0, 384, 256);
  const nx = 10, ny = 6, gw = 384 / nx, gh = 256 / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const g = x.createLinearGradient(i * gw, j * gh, (i + 1) * gw, (j + 1) * gh);
    g.addColorStop(0, '#24407a'); g.addColorStop(0.55, '#111d38'); g.addColorStop(1, '#1b3366');
    x.fillStyle = g; x.beginPath(); x.roundRect(i * gw + 1.5, j * gh + 1.5, gw - 3, gh - 3, 3); x.fill();
    x.fillStyle = 'rgba(210,220,235,.45)'; x.fillRect(i * gw + gw * 0.33, j * gh + 1.5, 1, gh - 3); x.fillRect(i * gw + gw * 0.66, j * gh + 1.5, 1, gh - 3);
  }
  return toTex(c);
});

export const M2 = {
  paint: (color = 0xffffff, rough = 0.38) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, roughnessMap: noiseTex(), bumpMap: noiseTex(), bumpScale: 0.015, metalness: 0.04, clearcoat: 0.55, clearcoatRoughness: 0.3 }),
  galv: (rough = 0.42) => new THREE.MeshStandardMaterial({ map: galvTex(), roughnessMap: noiseTex(), metalness: 0.85, roughness: rough, envMapIntensity: 1.1 }),
  steel: (color = 0xdfe6f0, rough = 0.3) => new THREE.MeshStandardMaterial({ color, map: brushedTex(), roughnessMap: brushedTex(), metalness: 0.92, roughness: rough, envMapIntensity: 1.15 }),
  ribbed: (r: number) => { const m = new THREE.MeshStandardMaterial({ map: rep(galvTex(), r, 1), bumpMap: rep(ribTex(), r * 2, 1), bumpScale: 2.2, metalness: 0.82, roughness: 0.4, envMapIntensity: 1.1 }); return m; },
  rubber: (color = 0x1b2130) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, roughnessMap: noiseTex(), metalness: 0 }),
  slot: () => new THREE.MeshStandardMaterial({ color: 0x9aa8bf, alphaMap: rep(slotTex(), 6, 4), alphaTest: 0.5, metalness: 0.75, roughness: 0.35, side: THREE.DoubleSide }),
  lcd: (a?: string, u?: string, b?: string) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: lcdTex(a, u, b), emissiveIntensity: 0.9, roughness: 0.2 }),
  dial: () => new THREE.MeshStandardMaterial({ map: dialTex(), roughness: 0.25 }),
  rack: () => new THREE.MeshStandardMaterial({ map: rackTex(), emissive: 0xffffff, emissiveMap: rackTex(), emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.3 }),
  pcb: () => new THREE.MeshStandardMaterial({ map: pcbTex(), roughness: 0.45, metalness: 0.1 }),
  solar: () => new THREE.MeshPhysicalMaterial({ map: solar2Tex(), metalness: 0.3, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3 }),
  blob: (o = 0.38) => new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: blobTex(), transparent: true, opacity: o, depthWrite: false }),
  leaf: (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, flatShading: true }),
};
