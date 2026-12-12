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
