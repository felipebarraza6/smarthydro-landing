import * as THREE from 'three';
import { seeded } from './textures';

export type SkyPalette = {
  zenith: string;
  mid: string;
  low: string;
  horizon: string;
  ground: string;
  sun: string;
};

/**
 * Atardecer coherente con #203562 / #16264A. El tramo bajo pasa por un gris azulado pálido
 * para que el degradé cálido → navy no se ensucie en morado.
 */
export const SUNSET: SkyPalette = {
  zenith: '#11204a',
  mid: '#34507f',
  low: '#b7bccb',
  horizon: '#f0c9a2',
  ground: '#3a372c',
  sun: '#ffd3a1',
};

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`;

const skyFragment = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uLow;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunColor;
  uniform float uSunDisc;
  varying vec3 vDir;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vDir);
    float e = d.y;
    vec3 s = normalize(uSunDir);
    vec2 hd = normalize(vec2(d.x, d.z) + 1e-5);
    vec2 hs = normalize(vec2(s.x, s.z) + 1e-5);
    float side = max(dot(hd, hs), 0.0);
    float warmBand = mix(0.03, 0.075, side);
    vec3 col = mix(uHorizon, uLow, smoothstep(0.0, warmBand, e));
    col = mix(col, uMid, smoothstep(warmBand * 0.7, 0.21, e));
    col = mix(col, uZenith, smoothstep(0.15, 0.62, e));
    col = mix(col, uGround, smoothstep(0.0, -0.1, e));
    float cosT = max(dot(d, s), 0.0);
    float glow = pow(cosT, 5.0) * 0.22 + pow(cosT, 40.0) * 0.5 + pow(cosT, 600.0) * 1.2;
    col += uSunColor * glow * (1.0 - smoothstep(0.2, 0.7, e));
    col += uSunColor * 0.16 * pow(side, 3.0) * exp(-max(e, 0.0) * 12.0);
    col = mix(col, uSunColor * 4.0, smoothstep(uSunDisc, uSunDisc + 0.0004, cosT) * uSunDisc);
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSkyDome(sunDir: THREE.Vector3, palette: SkyPalette = SUNSET, showSun = true) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uZenith: { value: new THREE.Color(palette.zenith) },
      uMid: { value: new THREE.Color(palette.mid) },
      uLow: { value: new THREE.Color(palette.low) },
      uHorizon: { value: new THREE.Color(palette.horizon) },
      uGround: { value: new THREE.Color(palette.ground) },
      uSunColor: { value: new THREE.Color(palette.sun) },
      uSunDisc: { value: showSun ? 0.99975 : 0 },
    },
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), material);
  mesh.name = 'SkyDome';
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  mesh.scale.setScalar(150);
  return mesh;
}

/** Mapa de entorno PBR generado desde el mismo cielo: metales reflejan el atardecer, no un estudio. */
export function createSkyEnvironment(renderer: THREE.WebGLRenderer, sunDir: THREE.Vector3, palette: SkyPalette = SUNSET) {
  const envScene = new THREE.Scene();
  const dome = createSkyDome(sunDir, palette, false);
  (dome.material as THREE.ShaderMaterial).depthTest = true;
  dome.scale.setScalar(50);
  envScene.add(dome);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(40, 32),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(palette.ground).multiplyScalar(0.6) }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.5;
  envScene.add(ground);
  const sunBlob = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(palette.sun).multiplyScalar(6) }),
  );
  sunBlob.position.copy(sunDir.clone().normalize().multiplyScalar(40));
  envScene.add(sunBlob);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.03, 0.1, 100);
  pmrem.dispose();
  envScene.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    (m.material as THREE.Material | undefined)?.dispose();
  });
  return rt.texture;
}

/**
 * Cordón montañoso (silueta andina) con nieve en cumbres. El color ya trae la perspectiva
 * atmosférica (sin niebla de escena, que a esta distancia lo lavaría por completo).
 * `envelope` modula la altura por x para bajar el cordón detrás del titular.
 */
export function createRidge(opts: {
  width: number;
  z: number;
  height: number;
  base: number;
  seed: number;
  color: string;
  top: string;
  snow?: string;
  snowLine?: number;
  envelope?: (x: number) => number;
}) {
  const segsX = 720;
  const segsY = 40;
  const geo = new THREE.PlaneGeometry(opts.width, 1, segsX, segsY);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const rand = seeded(opts.seed);
  const lattice = Array.from({ length: 512 }, () => rand());
  const vnoise = (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const a = lattice[((i % 512) + 512) % 512]!;
    const b = lattice[(((i + 1) % 512) + 512) % 512]!;
    const u = f * f * (3 - 2 * f);
    return a + (b - a) * u;
  };
  const hash2 = (ix: number, iy: number) => {
    let h = (ix * 374761393 + iy * 668265263 + opts.seed * 2147483) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const vnoise2 = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c0 = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return a + (b - a) * ux + (c0 - a) * uy + (a - b - c0 + d) * ux * uy;
  };
  const fbm2 = (x: number, y: number) => {
    let v = 0;
    let amp = 0.5;
    let norm = 0;
    for (let o = 0; o < 4; o++) {
      v += vnoise2(x, y) * amp;
      norm += amp;
      amp *= 0.5;
      x *= 2.03;
      y *= 2.03;
    }
    return v / norm;
  };
  const profile = (x: number) => {
    let h = 0;
    let amp = 0.6;
    let freq = 0.021;
    let norm = 0;
    for (let o = 0; o < 5; o++) {
      const n = 1 - Math.abs(vnoise(x * freq + o * 17.3) * 2 - 1);
      h += n * n * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.1;
    }
    const v = 0.28 + 0.72 * (h / norm);
    return v * (opts.envelope ? opts.envelope(x) : 1);
  };
  const cBase = new THREE.Color(opts.color);
  const cTop = new THREE.Color(opts.top);
  const cSnow = new THREE.Color(opts.snow ?? opts.top);
  const snowLine = opts.snowLine ?? 2;
  const c = new THREE.Color();
  const shadeCol = cBase.clone().multiplyScalar(0.78);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = pos.getY(i) + 0.5;
    const peak = profile(x);
    const top = opts.base + peak * opts.height;
    const y = THREE.MathUtils.lerp(opts.base - 8, top, Math.pow(t, 0.7));
    pos.setY(i, y);
    c.copy(cBase).lerp(cTop, Math.pow(t, 2));
    // Laderas: la que mira al sol (derecha) más clara; manchas de roca y nieve con borde irregular.
    const slope = (profile(x + 1.4) - profile(x - 1.4)) / 2.8;
    const lit = THREE.MathUtils.clamp(0.5 - slope * opts.height * 0.9, 0, 1);
    c.lerp(shadeCol, (1 - lit) * 0.5 * Math.pow(t, 0.6));
    const rock = fbm2(x * 0.16, y * 0.42);
    c.multiplyScalar(0.9 + 0.2 * rock);
    const rel = (y - opts.base) / opts.height;
    const line = snowLine + (fbm2(x * 0.35 + 9.1, y * 0.8) - 0.5) * 0.2;
    const snow = THREE.MathUtils.smoothstep(rel, line, line + 0.05) * (0.6 + 0.4 * THREE.MathUtils.smoothstep(lit, 0.2, 0.7));
    c.lerp(cSnow, snow);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  mesh.position.z = opts.z;
  mesh.renderOrder = -8;
  mesh.name = 'Ridge';
  return mesh;
}
