import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createLoggerCabinet, type LoggerCabinetHandle } from './LoggerCabinet';
import { STRATA_DEPTH, seeded, type TextureSet } from './textures';

/*
 * Pozo profundo en corte, técnicamente correcto:
 * - En superficie: cabezal, descarga con válvula, caudalímetro electromagnético, visor de flujo.
 * - Dentro del pozo: columna de impulsión, sensor de nivel colgado bajo el nivel dinámico,
 *   bomba sumergible al fondo.
 * - Estación IP67 en mástil con panel solar, cableada al caudalímetro y al sensor de nivel.
 *   En corte va después de la bajada, con los ductos tendidos por la bandeja de la descarga.
 * El plano de corte z = CUT_Z atraviesa el eje del pozo; todo lo que cruza el plano queda seccionado.
 */

export const CUT_Z = 0.19;
export const R_OUT = 0.352;
export const R_IN = 0.33;
export const R_BORE = 0.52;
export const PAD_TOP = 0.14;
export const STICK_TOP = 0.38;
export const FLANGE_TOP = 0.415;
export const PIPE_Y = 0.74;
export const PIPE_R = 0.085;
export const RISER_R = 0.062;
export const VALVE_X = 0.62;
export const METER_X = 1.72;
export const GLASS_X = 2.42;
export const SENSOR_X = -0.2;
/** Fin del tramo horizontal de la descarga; en corte baja al terreno y en el isométrico sigue a la poza. */
export const END_X = { section: 3.0, tile: 3.7 } as const;

const cutAt = (r: number) => Math.sqrt(Math.max(r * r - CUT_Z * CUT_Z, 0));
export const HALF_IN = cutAt(R_IN);
const HALF_OUT = cutAt(R_OUT);
const HALF_BORE = cutAt(R_BORE);

export const CUT_PLANE = new THREE.Plane(new THREE.Vector3(0, 0, -1), CUT_Z);

export const CAUSTIC_GLSL = /* glsl */ `
  float causticPattern(vec2 uv, float t) {
    vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
    vec2 i = p;
    float c = 1.0;
    float inten = 0.005;
    for (int n = 0; n < 4; n++) {
      float tt = t * (1.0 - (3.5 / float(n + 1)));
      i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
      c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
    }
    c /= 4.0;
    c = 1.17 - pow(c, 1.4);
    return clamp(pow(abs(c), 8.0), 0.0, 2.0);
  }
`;

export type SiteShared = {
  time: { value: number };
  level: { value: number };
  caustic: { value: number };
  /** Onda en la cara del corte: x, y, intensidad, tiempo de inicio. */
  faceRipple: { value: THREE.Vector4 };
  /** Onda en la superficie del agua: x, z, intensidad, tiempo de inicio. */
  surfaceRipple: { value: THREE.Vector4 };
  flow: { value: number };
};

export type SiteOptions = {
  tex: TextureSet;
  mode: 'section' | 'tile';
  quality: 'still' | 'live';
  logoUrl?: string;
  /** Profundidad del entubado (positivo). */
  depth: number;
  /** Cota del nivel dinámico dentro del pozo (negativa). */
  level: number;
  /** Cota del nivel estático en el acuífero, fuera del cono de depresión. */
  table?: number;
  /** Límites del bloque para el modo isométrico. */
  tile?: { x0: number; x1: number; z0: number; bottom: number };
  grassCount?: number;
  stationAt?: THREE.Vector3;
  stationYaw?: number;
  panelYaw?: number;
};

export type SiteAnchors = Record<
  | 'wellhead'
  | 'valve'
  | 'meter'
  | 'meterDisplay'
  | 'glass'
  | 'logger'
  | 'antenna'
  | 'panel'
  | 'column'
  | 'level'
  | 'sensor'
  | 'pump'
  | 'intake'
  | 'basin',
  THREE.Vector3
>;

export type SiteHandle = {
  group: THREE.Group;
  shared: SiteShared;
  anchors: SiteAnchors;
  cabinet: LoggerCabinetHandle;
  /** Superficie y cara de agua: para raycast del mouse. */
  waterSurface: THREE.Mesh;
  waterFace: THREE.Mesh;
  basinWater: THREE.Mesh | null;
  pulseMaterials: THREE.ShaderMaterial[];
  update: (elapsed: number) => void;
  setPointScale: (framebufferHeight: number) => void;
  dispose: () => void;
};

function rep(t: THREE.Texture, x: number, y: number, rot = 0) {
  const c = t.clone();
  c.repeat.set(x, y);
  if (rot) {
    c.center.set(0.5, 0.5);
    c.rotation = rot;
  }
  c.needsUpdate = true;
  return c;
}

function clipped<T extends THREE.Material>(m: T): T {
  m.clippingPlanes = [CUT_PLANE];
  m.clipShadows = true;
  return m;
}

/** Tapa de sección: caras traseras visibles por el corte, iluminadas como el plano de corte. */
function capMaterial(color: string, roughness = 0.62, metalness = 0.15) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.BackSide });
  clipped(m);
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);',
    );
  };
  m.customProgramCacheKey = () => 'section-cap';
  return m;
}

function withCap(mesh: THREE.Mesh, capColor: string, metal = 0.15) {
  const cap = new THREE.Mesh(mesh.geometry, capMaterial(capColor, 0.55, metal));
  cap.position.copy(mesh.position);
  cap.rotation.copy(mesh.rotation);
  cap.scale.copy(mesh.scale);
  cap.castShadow = false;
  cap.receiveShadow = false;
  return cap;
}

/** Tinte y cáusticas bajo el nivel del agua, inyectados en materiales PBR. */
function underwater(mat: THREE.MeshStandardMaterial, shared: SiteShared) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.time;
    shader.uniforms.uLevel = shared.level;
    shader.uniforms.uCaustic = shared.caustic;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vUWorld;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvUWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vUWorld;\nuniform float uTime;\nuniform float uLevel;\nuniform float uCaustic;\n${CAUSTIC_GLSL}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float uwMask = smoothstep(uLevel + 0.012, uLevel - 0.05, vUWorld.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.46, 0.78, 0.9), uwMask);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float uwDepth = max(uLevel - vUWorld.y, 0.0);
        float cz = causticPattern(vUWorld.xz * 1.35 + vec2(vUWorld.y * 0.33, -vUWorld.y * 0.21), uTime * 0.55);
        totalEmissiveRadiance += vec3(0.42, 0.78, 0.95) * cz * uwMask * exp(-uwDepth * 0.34) * uCaustic * 0.55;`,
      );
  };
  mat.customProgramCacheKey = () => 'underwater-v2';
  return mat;
}

/** Suelo húmedo bajo el nivel freático con cono de depresión alrededor del pozo. */
function wetSoil(mat: THREE.MeshStandardMaterial, table: number, cone: number) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTable = { value: table };
    shader.uniforms.uCone = { value: cone };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSWorld;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvSWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSWorld;\nuniform float uTable;\nuniform float uCone;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float wt = uTable - uCone * exp(-abs(vSWorld.x) / 1.15);
        float wet = smoothstep(wt + 0.05, wt - 0.09, vSWorld.y);
        float fringe = smoothstep(wt + 0.42, wt + 0.02, vSWorld.y) * (1.0 - wet);
        diffuseColor.rgb *= mix(1.0, 0.66, wet) * (1.0 - fringe * 0.16);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.96, 1.1), wet);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.48, wet);',
      );
  };
  mat.customProgramCacheKey = () => `wet-soil-${table}-${cone}`;
  return mat;
}

function horizontal(geo: THREE.BufferGeometry) {
  geo.rotateZ(Math.PI / 2);
  return geo;
}

function tube(points: THREE.Vector3[], radius: number, mat: THREE.Material, segs = 64, tension = 0.35) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', tension);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 10, false), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function boltRing(count: number, radius: number, axis: 'x' | 'y', at: THREE.Vector3, mat: THREE.Material, size = 0.016) {
  const geo = new THREE.CylinderGeometry(size, size, size * 1.6, 6);
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.PI / count;
    const p =
      axis === 'y'
        ? new THREE.Vector3(at.x + Math.cos(a) * radius, at.y, at.z + Math.sin(a) * radius)
        : new THREE.Vector3(at.x, at.y + Math.cos(a) * radius, at.z + Math.sin(a) * radius);
    e.set(0, 0, axis === 'x' ? Math.PI / 2 : 0);
    q.setFromEuler(e);
    m.compose(p, q, new THREE.Vector3(1, 1, 1));
    mesh.setMatrixAt(i, m);
  }
  mesh.castShadow = true;
  return mesh;
}

function displayTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 110, 10, 128, 128, 140);
  g.addColorStop(0, '#16305c');
  g.addColorStop(1, '#081329');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(213,222,238,0.18)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 132, 78, Math.PI * 0.8, Math.PI * 2.2);
  ctx.stroke();
  ctx.strokeStyle = '#CCCF07';
  ctx.beginPath();
  ctx.arc(128, 132, 78, Math.PI * 0.8, Math.PI * 1.72);
  ctx.stroke();
  ctx.strokeStyle = '#8fd3ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  const pts = [0.62, 0.55, 0.58, 0.47, 0.5, 0.41, 0.44, 0.38, 0.4, 0.33];
  pts.forEach((v, i) => {
    const x = 78 + i * 11;
    const y = 120 + v * 60;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.fillStyle = 'rgba(213,222,238,0.75)';
  ctx.fillRect(98, 196, 60, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function gaugeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f4f5f7';
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b2433';
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * 0.75 + (i / 20) * Math.PI * 1.5;
    const r0 = i % 5 === 0 ? 40 : 46;
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * r0, 64 + Math.sin(a) * r0);
    ctx.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54);
    ctx.stroke();
  }
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 3;
  const a = Math.PI * 0.75 + 0.58 * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46);
  ctx.stroke();
  ctx.fillStyle = '#1b2433';
  ctx.beginPath();
  ctx.arc(64, 64, 5, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ———————————————————— Shaders de agua ———————————————————— */

const worldVertex = /* glsl */ `
  varying vec3 vW;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const surfaceFragment = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uNormal;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uSky;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec4 uRipple;
  uniform vec2 uCenter;
  uniform float uRadius;
  uniform float uOpacity;
  uniform float uFoam;
  varying vec3 vW;
  vec2 nrm(vec2 uv) { return texture2D(uNormal, uv).xy * 2.0 - 1.0; }
  void main() {
    vec2 p = vW.xz;
    vec2 n = nrm(p * 1.4 + vec2(uTime * 0.035, uTime * 0.022)) + nrm(p * 2.6 - vec2(uTime * 0.028, -uTime * 0.04)) * 0.7;
    float age = uTime - uRipple.w;
    vec2 rd = p - uRipple.xy;
    float d = length(rd);
    float front = age * 0.42;
    float ring = sin((d - front) * 70.0) * exp(-abs(d - front) * 22.0) * exp(-age * 1.4) * step(0.0, age) * uRipple.z;
    n += normalize(rd + 1e-4) * ring * 1.6;
    vec3 N = normalize(vec3(n.x * 0.35, 1.0, n.y * 0.35));
    vec3 V = normalize(cameraPosition - vW);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 R = reflect(-V, N);
    vec3 refl = mix(uSky * 0.45, uSky, smoothstep(-0.1, 0.7, R.y));
    float spec = pow(max(dot(R, normalize(uSunDir)), 0.0), 180.0) * 2.4;
    float glint = pow(max(dot(R, normalize(uSunDir)), 0.0), 18.0) * 0.18;
    float edge = clamp(length(p - uCenter) / uRadius, 0.0, 1.0);
    float swirl = sin(atan(p.y - uCenter.y, p.x - uCenter.x) * 21.0 + uTime * 0.9 + n.x * 5.0) * 0.5 + 0.5;
    float foam = smoothstep(0.8, 1.0, edge) * (0.45 + 0.55 * swirl) * uFoam;
    foam += smoothstep(0.03, 0.0, abs(d - front)) * exp(-age * 2.0) * step(0.0, age) * uRipple.z * 0.8;
    vec3 base = mix(uShallow, uDeep, 0.35 + 0.35 * edge);
    vec3 col = mix(base, refl, fres) + uSunColor * (spec + glint);
    col = mix(col, vec3(0.9, 0.96, 1.0), clamp(foam, 0.0, 1.0) * 0.6);
    gl_FragColor = vec4(col, uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const faceFragment = /* glsl */ `
  uniform float uTime;
  uniform float uTop;
  uniform float uBottom;
  uniform float uHalf;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec4 uRipple;
  uniform float uFlow;
  varying vec3 vW;
  ${CAUSTIC_GLSL}
  void main() {
    float depth = uTop - vW.y;
    float t = clamp(depth / (uTop - uBottom), 0.0, 1.0);
    float x = vW.x / uHalf;
    vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 1.0, t));
    float alpha = mix(0.1, 0.44, pow(t, 0.9));
    alpha *= mix(0.72, 1.0, 1.0 - x * x);
    float rays = pow(0.5 + 0.5 * sin(x * 8.0 + vW.y * 0.7 + uTime * 0.22), 7.0);
    rays += pow(0.5 + 0.5 * sin(x * 14.0 - vW.y * 0.45 - uTime * 0.16 + 1.3), 9.0) * 0.6;
    rays *= exp(-depth * 0.5);
    float cs = causticPattern(vec2(vW.x * 1.7, vW.y * 0.85) + vec2(0.0, uTime * 0.05), uTime * 0.6) * exp(-depth * 1.1);
    float men = smoothstep(0.03, 0.0, abs(depth - 0.012));
    float age = uTime - uRipple.w;
    float rdist = distance(vW.xy, uRipple.xy);
    float rfront = age * 0.35;
    float ring = smoothstep(0.025, 0.0, abs(rdist - rfront)) * exp(-age * 1.8) * step(0.0, age) * uRipple.z;
    float stream = pow(0.5 + 0.5 * sin(vW.y * 9.0 - uTime * 2.4 * uFlow + x * 2.0), 12.0) * smoothstep(0.32, 0.0, abs(x)) * 0.12 * uFlow;
    vec3 add = vec3(0.62, 0.88, 1.0) * (rays * 0.2 + cs * 0.24 + stream) + vec3(0.86, 0.97, 1.0) * (men * 0.65 + ring * 0.5);
    gl_FragColor = vec4(col + add, clamp(alpha + men * 0.35 + (rays + cs) * 0.06 + ring * 0.2, 0.0, 0.94));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const basinFragment = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uNormal;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uSky;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec4 uRipple;
  uniform vec2 uInflow;
  uniform vec4 uBounds;
  varying vec3 vW;
  vec2 nrm(vec2 uv) { return texture2D(uNormal, uv).xy * 2.0 - 1.0; }
  void main() {
    vec2 p = vW.xz;
    vec2 n = nrm(p * 0.55 + vec2(uTime * 0.02, uTime * 0.012)) + nrm(p * 1.3 - vec2(uTime * 0.018, -uTime * 0.026)) * 0.8;
    float di = distance(p, uInflow);
    n += normalize(p - uInflow + 1e-4) * sin(di * 38.0 - uTime * 4.0) * exp(-di * 2.6) * 0.9;
    float age = uTime - uRipple.w;
    float dr = distance(p, uRipple.xy);
    float rf = age * 0.5;
    n += normalize(p - uRipple.xy + 1e-4) * sin((dr - rf) * 40.0) * exp(-abs(dr - rf) * 10.0) * exp(-age * 1.2) * step(0.0, age) * uRipple.z * 1.4;
    vec3 N = normalize(vec3(n.x * 0.32, 1.0, n.y * 0.32));
    vec3 V = normalize(cameraPosition - vW);
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 R = reflect(-V, N);
    vec3 refl = mix(uSky * 0.55, uSky, smoothstep(-0.1, 0.6, R.y));
    float spec = pow(max(dot(R, normalize(uSunDir)), 0.0), 140.0) * 2.0;
    float bands = smoothstep(0.55, 0.95, sin((n.x + n.y) * 3.0 + uTime * 0.3) * 0.5 + 0.5) * 0.12;
    vec2 e = min(p - uBounds.xy, uBounds.zw - p);
    float edge = smoothstep(0.16, 0.0, min(e.x, e.y));
    float foam = edge * (0.5 + 0.5 * sin((p.x + p.y) * 30.0 + uTime * 0.8 + n.x * 4.0)) * 0.55;
    foam += smoothstep(0.32, 0.0, di) * (0.6 + 0.4 * sin(uTime * 7.0 + di * 50.0));
    vec3 col = mix(uShallow, uDeep, 0.55 + n.x * 0.12) + bands;
    col = mix(col, refl, fres * 0.75) + uSunColor * spec;
    col = mix(col, vec3(0.92, 0.97, 1.0), clamp(foam, 0.0, 1.0) * 0.7);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const pulseVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const pulseFragment = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uDensity;
  uniform float uIntensity;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    float s = fract(vUv.y * uDensity - uTime * uSpeed);
    float band = smoothstep(0.0, 0.18, s) * smoothstep(0.42, 0.18, s);
    float fade = smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
    gl_FragColor = vec4(uColor * band * fade * uIntensity, 1.0);
  }
`;

const flowFragment = /* glsl */ `
  uniform float uTime;
  uniform float uFlow;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  void main() {
    float along = vUv.y * 5.0 - uTime * 1.6 * uFlow;
    float streak = pow(0.5 + 0.5 * sin(vUv.x * 40.0 + sin(along * 2.0) * 1.5), 10.0);
    vec2 cell = vec2(floor(vUv.x * 18.0), floor(along * 3.0));
    float b = step(0.86, hash(cell)) * smoothstep(0.35, 0.0, length(fract(vec2(vUv.x * 18.0, along * 3.0)) - 0.5));
    vec3 col = mix(vec3(0.07, 0.32, 0.42), vec3(0.2, 0.62, 0.74), 0.5 + 0.5 * sin(vUv.x * 6.283));
    col += vec3(0.6, 0.9, 1.0) * (streak * 0.35 + b * 0.9);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const particleVertex = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uBottom;
  uniform float uTop;
  uniform float uSpeed;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform vec2 uCenter;
  uniform float uSpread;
  uniform float uMode;
  varying float vAlpha;
  void main() {
    float range = uTop - uBottom;
    float y = uBottom + mod(aSeed.y * range + uTime * uSpeed * (0.6 + aSeed.w * 0.8), range);
    float a = aSeed.x * 6.2831 + uTime * (0.25 + aSeed.w * 0.3) * uMode;
    float r = mix(0.04, uSpread, aSeed.z);
    vec3 p = vec3(uCenter.x + cos(a) * r, y, uCenter.y + sin(a) * r * 0.9);
    p.x += sin(uTime * (0.6 + aSeed.w) + aSeed.y * 30.0) * 0.012 * (1.0 + uMode);
    vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float size = uSize * (0.45 + aSeed.w * 0.9);
    gl_PointSize = size * uPixelRatio * (8.0 / max(-mv.z, 0.1));
    float topFade = smoothstep(uTop, uTop - 0.12, y);
    float bottomFade = smoothstep(uBottom, uBottom + 0.25, y);
    vAlpha = topFade * bottomFade;
  }
`;

const bubbleFragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float rim = smoothstep(0.5, 0.36, d) - smoothstep(0.34, 0.12, d) * 0.65;
    float hi = smoothstep(0.16, 0.0, length(c - vec2(-0.14, -0.16)));
    vec3 col = vec3(0.82, 0.95, 1.0) * rim + vec3(1.0) * hi;
    gl_FragColor = vec4(col, (rim * 0.7 + hi) * vAlpha);
  }
`;

const dustFragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vec3(0.78, 0.92, 1.0), a * 0.42 * vAlpha);
  }
`;

function particleSystem(
  count: number,
  seed: number,
  frag: string,
  uniforms: Record<string, THREE.IUniform>,
  blending: THREE.Blending,
) {
  const rand = seeded(seed);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    seeds[i * 4] = rand();
    seeds[i * 4 + 1] = rand();
    seeds[i * 4 + 2] = Math.sqrt(rand());
    seeds[i * 4 + 3] = rand();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: particleVertex,
    fragmentShader: frag,
    transparent: true,
    depthWrite: false,
    blending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

/* ———————————————————— Construcción ———————————————————— */

export function buildWellSite(opts: SiteOptions): SiteHandle {
  const { tex, mode, quality } = opts;
  const still = quality === 'still';
  const endX = END_X[mode];
  const trayRoute = mode === 'section';
  const stationAt = opts.stationAt ?? (trayRoute ? new THREE.Vector3(endX + 0.84, 0, -0.42) : new THREE.Vector3(1.0, 0, -1.42));
  const stationYaw = opts.stationYaw ?? (trayRoute ? -0.15 : 0.28);
  const seg = still ? 96 : 48;
  const depth = opts.depth;
  const level = opts.level;
  const table = opts.table ?? level + 0.38;
  const group = new THREE.Group();
  group.name = 'WellSite';
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T) => {
    disposables.push(d);
    return d;
  };

  const shared: SiteShared = {
    time: { value: 0 },
    level: { value: level },
    caustic: { value: 1 },
    faceRipple: { value: new THREE.Vector4(0, 0, 0, -10) },
    surfaceRipple: { value: new THREE.Vector4(0, 0, 0, -10) },
    flow: { value: 1 },
  };

  const add = <T extends THREE.Object3D>(o: T, cast = true, receive = true) => {
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = cast;
        m.receiveShadow = receive;
      }
    });
    group.add(o);
    return o;
  };

  /* —— Materiales —— */
  const galv = (rx: number, ry: number, tint = '#ffffff', rot = 0) =>
    track(
      new THREE.MeshStandardMaterial({
        color: tint,
        map: rep(tex.galvanizedMap, rx, ry, rot),
        roughnessMap: rep(tex.galvanizedRough, rx, ry, rot),
        roughness: 1,
        metalness: 0.8,
        envMapIntensity: 1.15,
      }),
    );
  const brushed = (rx: number, ry: number, tint = '#ffffff') =>
    track(
      new THREE.MeshStandardMaterial({
        color: tint,
        map: rep(tex.brushedMap, rx, ry),
        roughnessMap: rep(tex.brushedRough, rx, ry),
        roughness: 1,
        metalness: 0.92,
        envMapIntensity: 1.3,
      }),
    );
  const concrete = (rx: number, ry: number) =>
    track(
      new THREE.MeshStandardMaterial({
        map: rep(tex.concreteMap, rx, ry),
        normalMap: rep(tex.concreteNormal, rx, ry),
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughness: 0.93,
        metalness: 0,
      }),
    );
  const paint = (color: string, roughness = 0.42, metalness = 0.28) =>
    track(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        normalMap: rep(tex.paintNormal, 3, 3),
        normalScale: new THREE.Vector2(0.14, 0.14),
        envMapIntensity: 1.1,
      }),
    );
  const plastic = (color: string, roughness = 0.6) =>
    track(new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 }));

  const casingLen = depth + STICK_TOP;
  const matCasingIn = underwater(
    clipped(galv(3, casingLen / 0.9, '#a7b0ba')),
    shared,
  );
  matCasingIn.side = THREE.BackSide;
  const matCasingOut = clipped(galv(3, 1.2));
  const matSteelCut = track(new THREE.MeshStandardMaterial({ color: '#d4dae1', roughness: 0.3, metalness: 0.9 }));
  const matRiser = underwater(galv(1, casingLen / 0.7, '#c4cbd3'), shared);
  const matPipe = galv(1.5, 6, '#ffffff', Math.PI / 2);
  const matNavy = paint('#203562');
  const matNavyDark = paint('#16264a', 0.5, 0.3);
  const matHousing = paint('#e6eaef', 0.36, 0.08);
  const matDarkSteel = track(new THREE.MeshStandardMaterial({ color: '#2a2f37', roughness: 0.45, metalness: 0.75 }));
  const matCable = plastic('#16191e', 0.55);
  const matConduit = plastic('#2a2f36', 0.5);
  const matPump = underwater(brushed(2, 3), shared);
  const matPumpDark = underwater(brushed(2, 1, '#8b939c'), shared);
  const matSensor = underwater(brushed(1, 2), shared);
  const matCableUw = underwater(plastic('#15181d', 0.5), shared);
  const matScreen = underwater(
    clipped(
      track(
        new THREE.MeshStandardMaterial({
          map: rep(tex.screenSlots, 6, 3),
          roughness: 0.55,
          metalness: 0.7,
          color: '#c3cad2',
        }),
      ),
    ),
    shared,
  );
  matScreen.side = THREE.BackSide;
  const matAccent = track(new THREE.MeshStandardMaterial({ color: '#CCCF07', roughness: 0.35, metalness: 0.1 }));

  /* —— Suelo —— */
  const groundMat = track(
    new THREE.MeshStandardMaterial({
      map: rep(tex.groundMap, 1, 1),
      normalMap: rep(tex.groundNormal, 1, 1),
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.96,
      metalness: 0,
    }),
  );
  groundMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGWorld;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvGWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGWorld;')
      .replace(
        '#include <map_fragment>',
        `if (length(vGWorld.xz) < ${(R_OUT - 0.004).toFixed(4)}) discard;
        vec2 gxz = vec2(vGWorld.x, -vGWorld.z);
        float farMix = smoothstep(7.0, 30.0, length(vGWorld.xz - cameraPosition.xz));
        vec4 g1 = texture2D(map, gxz / 5.5);
        vec4 g2 = texture2D(map, gxz / 23.0 + 0.37);
        vec4 g3 = texture2D(map, gxz / 1.7);
        vec3 gAvg = texture2D(map, gxz / 5.5, 6.0).rgb;
        vec3 gNear = mix(g1.rgb, g3.rgb, 0.35);
        diffuseColor.rgb *= mix(gNear, mix(gAvg, gNear, 0.35), farMix) * mix(0.82, 1.14, g2.g * 1.2);
        float worn = max(
          1.0 - smoothstep(0.7, 1.9, length(vGWorld.xz - vec2(0.15, -0.25))),
          1.0 - smoothstep(0.35, 1.0, length(vGWorld.xz - vec2(${stationAt.x.toFixed(2)}, ${(stationAt.z - 0.05).toFixed(2)})))
        );
        worn *= smoothstep(0.25, 0.65, g3.r + g2.g * 0.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.29, 0.21) * (0.8 + g3.g * 0.5), worn * 0.75);
        float far = smoothstep(9.0, 40.0, length(vGWorld.xz));
        vec4 g4 = texture2D(map, gxz / 67.0 + 0.71);
        float dry = smoothstep(0.3, 0.6, g4.r + g2.b * 0.3) * (0.5 + far * 0.45);
        vec3 straw = vec3(0.6, 0.5, 0.33) * (0.85 + g1.g * 0.3);
        diffuseColor.rgb = mix(diffuseColor.rgb, straw, dry);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.29, 0.22), smoothstep(0.55, 0.8, g4.g) * far * 0.35);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 0.97, 0.86), far * 0.45);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 gmapN = texture2D(normalMap, vec2(vGWorld.x, -vGWorld.z) / 5.5).xyz * 2.0 - 1.0;
        gmapN.xy *= normalScale * (1.0 - 0.75 * smoothstep(7.0, 30.0, length(vGWorld.xz - cameraPosition.xz)));
        normal = normalize(tbn * gmapN);`,
      );
  };
  groundMat.customProgramCacheKey = () => 'ground-world-uv';

  const tile = opts.tile;
  if (mode === 'section') {
    const geo = new THREE.PlaneGeometry(160, 120, 200, 150);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, CUT_Z - 60);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const dist = Math.hypot(x, z);
      const far = 0.6 * THREE.MathUtils.smoothstep(dist, 16, 48) * THREE.MathUtils.smoothstep(-z, 8, 26);
      const h =
        Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09 + 0.4) * 1.2 +
        Math.sin(x * 0.043 - z * 0.05) * 2.1 +
        Math.sin(x * 0.23 + z * 0.17) * 0.35;
      p.setY(i, Math.max(h, -0.6) * far);
    }
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, groundMat);
    ground.receiveShadow = true;
    ground.name = 'Ground';
    group.add(ground);
  } else if (tile) {
    const shape = new THREE.Shape();
    shape.moveTo(tile.x0, -CUT_Z);
    shape.lineTo(tile.x1, -CUT_Z);
    shape.lineTo(tile.x1, -tile.z0);
    shape.lineTo(tile.x0, -tile.z0);
    shape.closePath();
    const basinHole = new THREE.Path();
    basinHole.moveTo(2.6, 1.2);
    basinHole.lineTo(2.6, 3.2);
    basinHole.lineTo(4.8, 3.2);
    basinHole.lineTo(4.8, 1.2);
    basinHole.closePath();
    shape.holes.push(basinHole);
    const geo = new THREE.ShapeGeometry(shape, 24);
    geo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(geo, groundMat);
    ground.receiveShadow = true;
    group.add(ground);
  }

  /* —— Cara de corte con estratos —— */
  const strataMat = wetSoil(
    track(
      new THREE.MeshStandardMaterial({
        map: tex.strataMap,
        normalMap: tex.strataNormal,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.94,
        metalness: 0,
      }),
    ),
    table,
    table - level,
  );
  const blockBottom = tile ? -tile.bottom : -STRATA_DEPTH;
  const strataSpan = tile ? tile.bottom : STRATA_DEPTH;
  const facePlane = (x0: number, x1: number, y0: number, y1: number, z = CUT_Z) => {
    const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, z);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, pos.getX(i) / 6, 1 + pos.getY(i) / strataSpan);
    }
    return g;
  };
  const left = tile ? tile.x0 : -60;
  const right = tile ? tile.x1 : 60;
  const boreBottom = -depth - 0.14;
  const strataGeo = mergeGeometries([
    facePlane(left, -HALF_BORE, blockBottom, 0),
    facePlane(HALF_BORE, right, blockBottom, 0),
    facePlane(-HALF_BORE, HALF_BORE, blockBottom, boreBottom),
  ]);
  const strata = new THREE.Mesh(strataGeo, strataMat);
  strata.receiveShadow = true;
  strata.name = 'StrataFace';
  group.add(strata);

  if (tile) {
    const sideGeo = new THREE.PlaneGeometry(CUT_Z - tile.z0, tile.bottom);
    sideGeo.rotateY(Math.PI / 2);
    sideGeo.translate(tile.x1, -tile.bottom / 2, (CUT_Z + tile.z0) / 2);
    const uv = sideGeo.attributes.uv as THREE.BufferAttribute;
    const pos = sideGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, -pos.getZ(i) / 6 + 0.37, 1 + pos.getY(i) / tile.bottom);
    const side = new THREE.Mesh(sideGeo, strataMat);
    side.receiveShadow = true;
    group.add(side);
  }

  /* —— Prefiltro de grava y sello sanitario en el corte —— */
  const gravelMat = wetSoil(
    track(
      new THREE.MeshStandardMaterial({
        map: rep(tex.gravelMap, 1, 6),
        roughness: 0.9,
        metalness: 0,
      }),
    ),
    table,
    table - level,
  );
  const sealDepth = 0.85;
  const strip = (x0: number, x1: number, y0: number, y1: number, z = CUT_Z + 0.0004) => {
    const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, z);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 0.5, pos.getY(i) / 0.5);
    return g;
  };
  const gravel = new THREE.Mesh(
    mergeGeometries([
      strip(-HALF_BORE, -HALF_OUT, boreBottom, -sealDepth),
      strip(HALF_OUT, HALF_BORE, boreBottom, -sealDepth),
      strip(-HALF_BORE, HALF_BORE, boreBottom, -depth - 0.02),
    ]),
    gravelMat,
  );
  gravel.receiveShadow = true;
  group.add(gravel);
  const sealMat = concrete(1, 1);
  const seal = new THREE.Mesh(
    mergeGeometries([strip(-HALF_BORE, -HALF_OUT, -sealDepth, 0), strip(HALF_OUT, HALF_BORE, -sealDepth, 0)]),
    sealMat,
  );
  seal.receiveShadow = true;
  group.add(seal);

  /* —— Entubado (seccionado) —— */
  const casingIn = new THREE.Mesh(
    new THREE.CylinderGeometry(R_IN, R_IN, casingLen, seg, 1, true),
    matCasingIn,
  );
  casingIn.position.y = (STICK_TOP - depth) / 2;
  add(casingIn, false, true);

  const screenRanges: [number, number][] = [
    [-2.55, -3.45],
    [-3.9, -depth + 0.15],
  ];
  for (const [top, bottom] of screenRanges) {
    if (bottom >= top || top < -depth) continue;
    const s = new THREE.Mesh(
      new THREE.CylinderGeometry(R_IN - 0.003, R_IN - 0.003, top - bottom, seg, 1, true),
      matScreen,
    );
    s.position.y = (top + bottom) / 2;
    add(s, false, true);
  }

  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(R_OUT, R_OUT, STICK_TOP, seg, 1, true),
    matCasingOut,
  );
  stick.position.y = STICK_TOP / 2;
  add(stick);

  const cutEdges = new THREE.Mesh(
    mergeGeometries([
      strip(-HALF_OUT, -HALF_IN, -depth, STICK_TOP, CUT_Z + 0.0008),
      strip(HALF_IN, HALF_OUT, -depth, STICK_TOP, CUT_Z + 0.0008),
      strip(-HALF_OUT, HALF_OUT, -depth - 0.022, -depth, CUT_Z + 0.0008),
    ]),
    matSteelCut,
  );
  group.add(cutEdges);

  const bottomPlate = new THREE.Mesh(new THREE.CircleGeometry(R_IN, seg), underwater(clipped(paint('#3b3a36', 0.8, 0.4)), shared));
  bottomPlate.rotation.x = -Math.PI / 2;
  bottomPlate.position.y = -depth + 0.001;
  group.add(bottomPlate);

  /* —— Losa y brida del cabezal (seccionadas) —— */
  const padShape = new THREE.Shape();
  padShape.moveTo(-0.58, -0.62);
  padShape.lineTo(0.58, -0.62);
  padShape.lineTo(0.58, 0.62);
  padShape.lineTo(-0.58, 0.62);
  padShape.closePath();
  const padHole = new THREE.Path();
  padHole.absarc(0, 0, R_OUT + 0.002, 0, Math.PI * 2, true);
  padShape.holes.push(padHole);
  const padGeo = new THREE.ExtrudeGeometry(padShape, {
    depth: PAD_TOP,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: seg,
  });
  padGeo.rotateX(-Math.PI / 2);
  const pad = new THREE.Mesh(padGeo, clipped(concrete(1.2, 1.2)));
  add(pad);
  group.add(withCap(pad, '#9c9890', 0));

  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, FLANGE_TOP - STICK_TOP, seg), clipped(galv(2, 0.3)));
  flange.position.y = (STICK_TOP + FLANGE_TOP) / 2;
  add(flange);
  group.add(withCap(flange, '#c9d0d8', 0.8));
  const flangeBolts = boltRing(12, 0.41, 'y', new THREE.Vector3(0, FLANGE_TOP + 0.012, 0), clipped(matDarkSteel.clone()));
  track(flangeBolts.material as THREE.Material);
  group.add(flangeBolts);

  /* —— Columna de impulsión —— */
  const motorH = 0.8;
  const pumpBottom = -depth + 0.28;
  const motorTop = pumpBottom + motorH;
  const intakeTop = motorTop + 0.18;
  const stagesTop = intakeTop + 0.56;
  const headTop = stagesTop + 0.13;
  const riserTop = PIPE_Y - 0.16;
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(RISER_R, RISER_R, FLANGE_TOP - headTop, 32), matRiser);
  riser.position.y = (FLANGE_TOP + headTop) / 2;
  add(riser);
  const couplingGeo = new THREE.CylinderGeometry(RISER_R + 0.012, RISER_R + 0.012, 0.07, 32);
  for (let y = headTop + 1.25; y < FLANGE_TOP - 0.3; y += 1.45) {
    const c = new THREE.Mesh(couplingGeo, matRiser);
    c.position.y = y;
    add(c);
  }
  const reducer = new THREE.Mesh(new THREE.CylinderGeometry(PIPE_R, RISER_R + 0.006, 0.07, 32), matPipe);
  reducer.position.y = FLANGE_TOP + 0.035;
  add(reducer);
  const vertical = new THREE.Mesh(new THREE.CylinderGeometry(PIPE_R, PIPE_R, riserTop - FLANGE_TOP - 0.07, 32), matPipe);
  vertical.position.y = (riserTop + FLANGE_TOP + 0.07) / 2;
  add(vertical);
  const elbowGeo = new THREE.TorusGeometry(0.16, PIPE_R, 20, 32, Math.PI / 2);
  const elbow = new THREE.Mesh(elbowGeo, matPipe);
  elbow.rotation.z = Math.PI / 2;
  elbow.position.set(0.16, riserTop, 0);
  add(elbow);

  /* —— Descarga en superficie: válvula, caudalímetro, visor —— */
  const pipeRun = (x0: number, x1: number) => {
    const m = new THREE.Mesh(horizontal(new THREE.CylinderGeometry(PIPE_R, PIPE_R, x1 - x0, 32)), matPipe);
    m.position.set((x0 + x1) / 2, PIPE_Y, 0);
    add(m);
  };
  pipeRun(0.16, VALVE_X - 0.12);
  pipeRun(VALVE_X + 0.12, METER_X - 0.2);
  pipeRun(METER_X + 0.2, GLASS_X - 0.19);
  pipeRun(GLASS_X + 0.19, endX);

  const pipeFlange = (x: number, r = 0.15, bolts = 8) => {
    const f = new THREE.Mesh(horizontal(new THREE.CylinderGeometry(r, r, 0.032, 40)), galv(1, 0.2));
    f.position.set(x, PIPE_Y, 0);
    add(f);
    add(boltRing(bolts, r - 0.028, 'x', new THREE.Vector3(x, PIPE_Y, 0), matDarkSteel, 0.012));
  };

  // Ventosa
  const ventStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.08, 16), matPipe);
  ventStem.position.set(0.36, PIPE_Y + PIPE_R + 0.03, 0);
  add(ventStem);
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 24), matNavy);
  vent.position.set(0.36, PIPE_Y + PIPE_R + 0.12, 0);
  add(vent);
  const ventCap = new THREE.Mesh(new THREE.SphereGeometry(0.046, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), matNavyDark);
  ventCap.position.set(0.36, PIPE_Y + PIPE_R + 0.18, 0);
  add(ventCap);

  // Válvula de compuerta
  pipeFlange(VALVE_X - 0.1);
  pipeFlange(VALVE_X + 0.1);
  const valveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.17, 32), matNavy);
  valveBody.rotation.z = Math.PI / 2;
  valveBody.position.set(VALVE_X, PIPE_Y, 0);
  add(valveBody);
  const bonnet = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.24, 24), matNavy);
  bonnet.position.set(VALVE_X, PIPE_Y + 0.17, 0);
  add(bonnet);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 12), matSteelCut);
  stem.position.set(VALVE_X, PIPE_Y + 0.35, 0);
  add(stem);
  const wheel = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 12, 48), matDarkSteel);
  rim.rotation.x = Math.PI / 2;
  wheel.add(rim);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.22, 8), matDarkSteel);
    spoke.rotation.z = Math.PI / 2;
    spoke.rotation.y = (i / 3) * Math.PI;
    wheel.add(spoke);
  }
  wheel.position.set(VALVE_X, PIPE_Y + 0.4, 0);
  add(wheel);

  // Manómetro
  const gaugeStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 12), matSteelCut);
  gaugeStem.position.set(1.15, PIPE_Y + PIPE_R + 0.04, 0);
  add(gaugeStem);
  const gaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.035, 32), matSteelCut);
  gaugeBody.rotation.x = Math.PI / 2;
  gaugeBody.position.set(1.15, PIPE_Y + PIPE_R + 0.15, 0);
  add(gaugeBody);
  const gTex = gaugeTexture();
  track(gTex);
  const gaugeFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.052, 32),
    track(new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.3, metalness: 0 })),
  );
  gaugeFace.position.set(1.15, PIPE_Y + PIPE_R + 0.15, 0.0185);
  add(gaugeFace, false, false);

  // Caudalímetro electromagnético en la descarga
  pipeFlange(METER_X - 0.17, 0.165);
  pipeFlange(METER_X + 0.17, 0.165);
  const meterBody = new THREE.Mesh(horizontal(new THREE.CylinderGeometry(0.125, 0.125, 0.31, 48)), matNavy);
  meterBody.position.set(METER_X, PIPE_Y, 0);
  add(meterBody);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.13), matNavy);
  saddle.position.set(METER_X, PIPE_Y + 0.115, 0);
  add(saddle);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.13, 20), matHousing);
  neck.position.set(METER_X, PIPE_Y + 0.2, 0);
  add(neck);
  const headY = PIPE_Y + 0.35;
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.1, 48), matHousing);
  housing.rotation.x = Math.PI / 2;
  housing.position.set(METER_X, headY, 0);
  add(housing);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.011, 14, 56), matAccent);
  bezel.position.set(METER_X, headY, 0.052);
  add(bezel);
  const dTex = displayTexture();
  track(dTex);
  const display = new THREE.Mesh(
    new THREE.CircleGeometry(0.088, 48),
    track(
      new THREE.MeshStandardMaterial({
        map: dTex,
        emissiveMap: dTex,
        emissive: '#ffffff',
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0,
      }),
    ),
  );
  display.position.set(METER_X, headY, 0.0515);
  add(display, false, false);
  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(0.092, 48),
    track(
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.04,
        metalness: 0,
        transparent: true,
        opacity: 0.18,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.6,
      }),
    ),
  );
  glass.position.set(METER_X, headY, 0.056);
  add(glass, false, false);
  const meterGlandA = new THREE.Vector3(METER_X - 0.045, headY - 0.112, -0.01);
  const meterGlandB = new THREE.Vector3(METER_X + 0.045, headY - 0.112, -0.01);
  for (const g of [meterGlandA, meterGlandB]) {
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.035, 12), matCable);
    gl.position.copy(g).add(new THREE.Vector3(0, -0.012, 0));
    add(gl);
  }

  // Visor de flujo (vidrio) con agua en movimiento
  pipeFlange(GLASS_X - 0.17, 0.14, 6);
  pipeFlange(GLASS_X + 0.17, 0.14, 6);
  const flowMat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.time, uFlow: shared.flow },
    vertexShader: pulseVertex,
    fragmentShader: flowFragment,
  });
  track(flowMat);
  const flowCore = new THREE.Mesh(horizontal(new THREE.CylinderGeometry(PIPE_R * 0.9, PIPE_R * 0.9, 0.31, 40, 1, true)), flowMat);
  flowCore.rotation.y = Math.PI;
  flowCore.position.set(GLASS_X, PIPE_Y, 0);
  group.add(flowCore);
  const glassTube = new THREE.Mesh(
    horizontal(new THREE.CylinderGeometry(PIPE_R + 0.004, PIPE_R + 0.004, 0.31, 48, 1, true)),
    track(
      new THREE.MeshPhysicalMaterial({
        color: '#f2fbff',
        roughness: 0.04,
        metalness: 0,
        transmission: 1,
        thickness: 0.02,
        ior: 1.5,
        envMapIntensity: 1.4,
        specularIntensity: 1,
      }),
    ),
  );
  glassTube.position.set(GLASS_X, PIPE_Y, 0);
  group.add(glassTube);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rod = new THREE.Mesh(horizontal(new THREE.CylinderGeometry(0.006, 0.006, 0.34, 8)), matSteelCut);
    rod.position.set(GLASS_X, PIPE_Y + Math.cos(a) * 0.118, Math.sin(a) * 0.118);
    add(rod);
  }

  // Apoyos
  const supportXs = mode === 'tile' ? [1.18, 3.05] : [1.18, 2.8];
  for (const sx of supportXs) {
    const h = PIPE_Y - PIPE_R;
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.15, h, 0.22), concrete(0.4, 0.7));
    block.position.set(sx, h / 2, 0);
    add(block);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(PIPE_R + 0.008, 0.01, 8, 28, Math.PI), matSteelCut);
    strap.rotation.y = Math.PI / 2;
    strap.position.set(sx, PIPE_Y, 0);
    add(strap);
  }

  // Salida de la descarga
  let basinWater: THREE.Mesh | null = null;
  const basinBounds = new THREE.Vector4(2.6, -3.2, 4.8, -1.2);
  if (mode === 'section') {
    const elbow2 = new THREE.Mesh(elbowGeo, matPipe);
    elbow2.position.set(endX, PIPE_Y - 0.16, 0);
    add(elbow2);
    const down = new THREE.Mesh(new THREE.CylinderGeometry(PIPE_R, PIPE_R, PIPE_Y - 0.16 + 0.35, 32), matPipe);
    down.position.set(endX + 0.16, (PIPE_Y - 0.16 - 0.35) / 2, 0);
    add(down);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.08, 32), concrete(0.6, 0.2));
    collar.position.set(endX + 0.16, 0.03, 0);
    add(collar);
  } else {
    const basis = (x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) =>
      new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    const elbow2 = new THREE.Mesh(elbowGeo, matPipe);
    elbow2.quaternion.copy(basis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
    elbow2.position.set(endX, PIPE_Y, -0.16);
    add(elbow2);
    const backRun = new THREE.Mesh(new THREE.CylinderGeometry(PIPE_R, PIPE_R, 1.12, 32), matPipe);
    backRun.rotation.x = Math.PI / 2;
    backRun.position.set(endX + 0.16, PIPE_Y, -0.16 - 0.56);
    add(backRun);
    const outletElbow = new THREE.Mesh(elbowGeo, matPipe);
    outletElbow.quaternion.copy(basis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0)));
    outletElbow.position.set(endX + 0.16, PIPE_Y - 0.16, -1.28);
    add(outletElbow);
    const outlet = new THREE.Mesh(new THREE.CylinderGeometry(PIPE_R, PIPE_R, 0.22, 32), matPipe);
    outlet.position.set(endX + 0.16, PIPE_Y - 0.27, -1.44);
    add(outlet);
    const support3 = new THREE.Mesh(new THREE.BoxGeometry(0.3, PIPE_Y - PIPE_R, 0.22), concrete(0.5, 0.8));
    support3.position.set(endX + 0.16, (PIPE_Y - PIPE_R) / 2, -0.8);
    add(support3);

    const bw = basinBounds.z - basinBounds.x;
    const bd = basinBounds.w - basinBounds.y;
    const bcx = (basinBounds.x + basinBounds.z) / 2;
    const bcz = (basinBounds.y + basinBounds.w) / 2;
    const wallMat = concrete(2, 0.6);
    const basinDepth = 0.55;
    const walls: [number, number, number, number, number][] = [
      [bcx, bcz + bd / 2, bw, 0, 0],
      [bcx, bcz - bd / 2, bw, 0, Math.PI],
      [bcx - bw / 2, bcz, bd, 0, -Math.PI / 2],
      [bcx + bw / 2, bcz, bd, 0, Math.PI / 2],
    ];
    for (const [wx, wz, w, , ry] of walls) {
      const g = new THREE.PlaneGeometry(w, basinDepth);
      const m = new THREE.Mesh(g, wallMat);
      m.position.set(wx, -basinDepth / 2, wz);
      m.rotation.y = ry + Math.PI;
      m.receiveShadow = true;
      group.add(m);
    }
    const coping = mergeGeometries([
      new THREE.BoxGeometry(bw + 0.24, 0.06, 0.12).translate(bcx, 0.03, bcz + bd / 2 + 0.06),
      new THREE.BoxGeometry(bw + 0.24, 0.06, 0.12).translate(bcx, 0.03, bcz - bd / 2 - 0.06),
      new THREE.BoxGeometry(0.12, 0.06, bd).translate(bcx - bw / 2 - 0.06, 0.03, bcz),
      new THREE.BoxGeometry(0.12, 0.06, bd).translate(bcx + bw / 2 + 0.06, 0.03, bcz),
    ]);
    add(new THREE.Mesh(coping, concrete(3, 0.3)));
    const basinMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: shared.time,
        uNormal: { value: tex.waterNormal },
        uDeep: { value: new THREE.Color('#0d3b5c') },
        uShallow: { value: new THREE.Color('#2b7fa3') },
        uSky: { value: new THREE.Color('#9fb8dd') },
        uSunColor: { value: new THREE.Color('#ffe2bf') },
        uSunDir: { value: new THREE.Vector3(0.8, 0.45, 0.4) },
        uRipple: shared.surfaceRipple,
        uInflow: { value: new THREE.Vector2(endX + 0.16, -1.44) },
        uBounds: { value: basinBounds },
      },
      vertexShader: worldVertex,
      fragmentShader: basinFragment,
    });
    track(basinMat);
    const bwGeo = new THREE.PlaneGeometry(bw, bd);
    bwGeo.rotateX(-Math.PI / 2);
    basinWater = new THREE.Mesh(bwGeo, basinMat);
    basinWater.position.set(bcx, -0.12, bcz);
    basinWater.name = 'BasinWater';
    group.add(basinWater);
    const stream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.075, PIPE_Y - 0.38 + 0.12, 20, 1, true),
      track(
        new THREE.MeshStandardMaterial({
          color: '#cdeefc',
          roughness: 0.15,
          metalness: 0,
          transparent: true,
          opacity: 0.6,
          emissive: '#2a6c8c',
          emissiveIntensity: 0.45,
          depthWrite: false,
        }),
      ),
    );
    stream.position.set(endX + 0.16, (PIPE_Y - 0.38 - 0.12) / 2, -1.44);
    group.add(stream);
  }

  /* —— Cableado en el pozo: el sensor cuelga bajo el nivel dinámico y sobre la succión —— */
  const sensorTop = level - Math.min(0.78, Math.max(0.25, (level - intakeTop) * 0.45));
  const sensorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.27, 24), matSensor);
  sensorBody.position.set(SENSOR_X, sensorTop - 0.135, 0);
  add(sensorBody);
  const sensorNose = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.014, 0.045, 24), matPumpDark);
  sensorNose.position.set(SENSOR_X, sensorTop - 0.292, 0);
  add(sensorNose);
  const sensorBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.05, 16), matCableUw);
  sensorBoot.position.set(SENSOR_X, sensorTop + 0.02, 0);
  add(sensorBoot);
  add(
    tube(
      [
        new THREE.Vector3(SENSOR_X, sensorTop + 0.04, 0),
        new THREE.Vector3(SENSOR_X + 0.006, (sensorTop + level) / 2, 0.004),
        new THREE.Vector3(SENSOR_X - 0.004, level + 0.6, -0.004),
        new THREE.Vector3(SENSOR_X, FLANGE_TOP + 0.02, 0),
      ],
      0.0055,
      matCableUw,
      96,
    ),
  );

  const pumpCablePts = [
    new THREE.Vector3(0.122, motorTop - 0.06, -0.05),
    new THREE.Vector3(0.152, intakeTop + 0.05, -0.035),
    new THREE.Vector3(0.152, stagesTop - 0.05, -0.035),
    new THREE.Vector3(0.082, headTop + 0.25, -0.04),
    new THREE.Vector3(0.078, (headTop + FLANGE_TOP) / 2, -0.045),
    new THREE.Vector3(0.09, FLANGE_TOP - 0.3, -0.08),
    new THREE.Vector3(0.13, FLANGE_TOP + 0.02, -0.15),
  ];
  add(tube(pumpCablePts, 0.009, matCableUw, 160, 0.2));
  const strapGeo = new THREE.TorusGeometry(RISER_R + 0.012, 0.005, 6, 28);
  strapGeo.rotateX(Math.PI / 2);
  for (let y = headTop + 0.6; y < FLANGE_TOP - 0.4; y += 1.1) {
    const s = new THREE.Mesh(strapGeo, matCableUw);
    s.position.set(0.01, y, -0.008);
    add(s);
  }

  /* —— Bomba sumergible al fondo —— */
  const pump = new THREE.Group();
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.13, motorH, 48), matPump);
  motor.position.y = pumpBottom + motorH / 2;
  pump.add(motor);
  const motorBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.06, 48), matPumpDark);
  motorBase.position.y = pumpBottom - 0.03;
  pump.add(motorBase);
  for (const y of [pumpBottom + 0.05, motorTop - 0.05]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.139, 0.139, 0.025, 48), matPumpDark);
    ring.position.y = y;
    pump.add(ring);
  }
  const intake = new THREE.Mesh(
    new THREE.CylinderGeometry(0.122, 0.122, intakeTop - motorTop, 48, 1, true),
    underwater(
      track(
        new THREE.MeshStandardMaterial({
          map: rep(tex.screenSlots, 4, 1, Math.PI / 2),
          roughness: 0.4,
          metalness: 0.85,
          color: '#d3d9df',
        }),
      ),
      shared,
    ),
  );
  intake.position.y = (motorTop + intakeTop) / 2;
  pump.add(intake);
  const intakeCore = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, intakeTop - motorTop, 24), matPumpDark);
  intakeCore.position.y = intake.position.y;
  pump.add(intakeCore);
  const stageH = (stagesTop - intakeTop) / 5;
  for (let i = 0; i < 5; i++) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, stageH - 0.012, 48), matPump);
    st.position.y = intakeTop + stageH * (i + 0.5);
    pump.add(st);
    const groove = new THREE.Mesh(new THREE.CylinderGeometry(0.133, 0.133, 0.012, 48), matPumpDark);
    groove.position.y = intakeTop + stageH * (i + 1);
    pump.add(groove);
  }
  const head = new THREE.Mesh(new THREE.CylinderGeometry(RISER_R + 0.016, 0.14, headTop - stagesTop, 48), matPump);
  head.position.y = (stagesTop + headTop) / 2;
  pump.add(head);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.03, stagesTop - intakeTop + 0.05, 0.012), matPumpDark);
  guard.position.set(0.152, (intakeTop + stagesTop) / 2, -0.02);
  guard.rotation.y = -0.25;
  pump.add(guard);
  add(pump);

  /* —— Agua del pozo —— */
  const surfShape = new THREE.Shape();
  const surfR = R_IN - 0.002;
  const phi0 = Math.asin(-CUT_Z / surfR);
  surfShape.moveTo(Math.cos(phi0) * surfR, Math.sin(phi0) * surfR);
  surfShape.absarc(0, 0, surfR, phi0, Math.PI - phi0, false);
  surfShape.closePath();
  const surfGeo = new THREE.ShapeGeometry(surfShape, seg);
  surfGeo.rotateX(-Math.PI / 2);
  const surfaceMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.time,
      uNormal: { value: tex.waterNormal },
      uDeep: { value: new THREE.Color('#06324a') },
      uShallow: { value: new THREE.Color('#1f7f99') },
      uSky: { value: new THREE.Color('#7ea3c9') },
      uSunColor: { value: new THREE.Color('#fff0d8') },
      uSunDir: { value: new THREE.Vector3(0.3, 1, 0.6) },
      uRipple: shared.surfaceRipple,
      uCenter: { value: new THREE.Vector2(0, 0) },
      uRadius: { value: surfR },
      uOpacity: { value: 0.9 },
      uFoam: { value: 1 },
    },
    vertexShader: worldVertex,
    fragmentShader: surfaceFragment,
    transparent: true,
    depthWrite: false,
  });
  track(surfaceMat);
  const waterSurface = new THREE.Mesh(surfGeo, surfaceMat);
  waterSurface.position.y = level;
  waterSurface.renderOrder = 4;
  waterSurface.name = 'WaterSurface';
  group.add(waterSurface);

  const colH = level - -depth;
  const faceGeo = new THREE.PlaneGeometry(HALF_IN * 2, colH, 1, 1);
  const refract = new THREE.Mesh(
    faceGeo,
    track(
      new THREE.MeshPhysicalMaterial({
        color: '#d8f3fa',
        roughness: 0.06,
        metalness: 0,
        transmission: 1,
        thickness: 0.45,
        ior: 1.333,
        attenuationColor: new THREE.Color('#2a8aa3'),
        attenuationDistance: 1.7,
        normalMap: rep(tex.waterNormal, 1, colH / 0.7),
        normalScale: new THREE.Vector2(0.22, 0.22),
        specularIntensity: 0.6,
        envMapIntensity: 0.6,
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  refract.position.set(0, (level - depth) / 2, CUT_Z + 0.0012);
  refract.renderOrder = 2;
  group.add(refract);

  const faceMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.time,
      uTop: { value: level },
      uBottom: { value: -depth },
      uHalf: { value: HALF_IN },
      uDeep: { value: new THREE.Color('#041a33') },
      uShallow: { value: new THREE.Color('#2f9dbb') },
      uRipple: shared.faceRipple,
      uFlow: shared.flow,
    },
    vertexShader: worldVertex,
    fragmentShader: faceFragment,
    transparent: true,
    depthWrite: false,
  });
  track(faceMat);
  const waterFace = new THREE.Mesh(faceGeo.clone(), faceMat);
  waterFace.position.set(0, (level - depth) / 2, CUT_Z + 0.0016);
  waterFace.renderOrder = 5;
  waterFace.name = 'WaterFace';
  group.add(waterFace);

  const pixelRatio = { value: 1 };
  const bubbles = particleSystem(
    still ? 260 : 170,
    9,
    bubbleFragment,
    {
      uTime: shared.time,
      uBottom: { value: motorTop - 0.05 },
      uTop: { value: level - 0.01 },
      uSpeed: { value: 0.32 },
      uSize: { value: 0.07 },
      uPixelRatio: pixelRatio,
      uCenter: { value: new THREE.Vector2(0.02, 0.0) },
      uSpread: { value: 0.24 },
      uMode: { value: 1 },
    },
    THREE.NormalBlending,
  );
  bubbles.renderOrder = 3;
  group.add(bubbles);
  const dust = particleSystem(
    still ? 520 : 300,
    17,
    dustFragment,
    {
      uTime: shared.time,
      uBottom: { value: -depth + 0.05 },
      uTop: { value: level - 0.02 },
      uSpeed: { value: 0.012 },
      uSize: { value: 0.028 },
      uPixelRatio: pixelRatio,
      uCenter: { value: new THREE.Vector2(0, -0.05) },
      uSpread: { value: 0.3 },
      uMode: { value: 0.15 },
    },
    THREE.AdditiveBlending,
  );
  dust.renderOrder = 3;
  group.add(dust);
  track(bubbles.geometry);
  track(bubbles.material as THREE.Material);
  track(dust.geometry);
  track(dust.material as THREE.Material);

  /* —— Pulso de flujo: columna y descarga —— */
  const pulseMaterials: THREE.ShaderMaterial[] = [];
  const pulse = (color: string, speed: number, density: number, intensity: number) => {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTime: shared.time,
        uSpeed: { value: speed },
        uDensity: { value: density },
        uIntensity: { value: intensity },
        uColor: { value: new THREE.Color(color) },
      },
      vertexShader: pulseVertex,
      fragmentShader: pulseFragment,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    pulseMaterials.push(m);
    return track(m);
  };
  const riserPulse = new THREE.Mesh(
    new THREE.CylinderGeometry(RISER_R + 0.004, RISER_R + 0.004, FLANGE_TOP - headTop, 32, 1, true),
    pulse('#7fdcff', 0.22, (FLANGE_TOP - headTop) / 0.9, still ? 0.26 : 0.6),
  );
  riserPulse.position.y = (FLANGE_TOP + headTop) / 2;
  riserPulse.renderOrder = 3;
  riserPulse.visible = !still;
  group.add(riserPulse);
  const dischargePulse = new THREE.Mesh(
    horizontal(new THREE.CylinderGeometry(PIPE_R + 0.004, PIPE_R + 0.004, endX - 0.16, 32, 1, true)),
    pulse('#d9f26a', 0.3, (endX - 0.16) / 0.55, still ? 0 : 0.55),
  );
  dischargePulse.rotation.y = Math.PI;
  dischargePulse.visible = !still;
  dischargePulse.position.set((endX + 0.16) / 2, PIPE_Y, 0);
  dischargePulse.renderOrder = 3;
  group.add(dischargePulse);

  /* —— Estación de telemetría —— */
  const station = new THREE.Group();
  station.position.copy(stationAt);
  station.rotation.y = stationYaw;
  group.add(station);
  const footing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), concrete(0.5, 0.5));
  footing.position.set(0, 0.07, -0.12);
  station.add(footing);
  const mastH = 2.2;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, mastH, 24), galv(1, 4));
  mast.position.set(0, 0.14 + mastH / 2, -0.2);
  station.add(mast);
  const mastBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.2), matSteelCut);
  mastBase.position.set(0, 0.146, -0.2);
  station.add(mastBase);
  const cabinet = createLoggerCabinet({ quality: still ? 'high' : 'low', logoUrl: opts.logoUrl });
  const cabScale = 0.62;
  cabinet.group.scale.setScalar(cabScale);
  const cabY = 1.18;
  cabinet.group.position.set(0, cabY, 0);
  station.add(cabinet.group);
  for (const by of [cabY + 0.24, cabY - 0.24]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.014), galv(1, 0.3));
    bar.position.set(0, by, -0.155);
    station.add(bar);
    const ub = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 20, Math.PI), matSteelCut);
    ub.rotation.set(Math.PI / 2, 0, 0);
    ub.position.set(0, by, -0.2);
    station.add(ub);
  }
  const panelGroup = new THREE.Group();
  panelGroup.position.set(0, 0.14 + mastH + 0.02, -0.2);
  panelGroup.rotation.y = opts.panelYaw ?? (trayRoute ? 0.95 : 0.6);
  station.add(panelGroup);
  const panelTilt = new THREE.Group();
  panelTilt.rotation.x = -0.72;
  panelTilt.position.set(0, 0.08, 0.05);
  panelGroup.add(panelTilt);
  const pw = 0.64;
  const ph = 0.44;
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(pw, ph, 0.032),
    track(new THREE.MeshStandardMaterial({ color: '#c8ced6', roughness: 0.35, metalness: 0.85 })),
  );
  panelTilt.add(frame);
  const cellsTex = rep(tex.solarCells, 1, 1, Math.PI / 2);
  const cells = new THREE.Mesh(
    new THREE.PlaneGeometry(pw - 0.03, ph - 0.03),
    track(
      new THREE.MeshPhysicalMaterial({
        map: cellsTex,
        roughness: 0.18,
        metalness: 0.25,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.3,
      }),
    ),
  );
  cells.position.z = 0.0165;
  panelTilt.add(cells);
  const jbox = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.03), matCable);
  jbox.position.set(0, -0.05, -0.03);
  panelTilt.add(jbox);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.05), galv(0.3, 0.5));
  arm.position.set(0, 0.04, 0);
  panelGroup.add(arm);

  const glandsStation = cabinet.glandPoints.map((p) =>
    p.clone().multiplyScalar(cabScale).add(new THREE.Vector3(0, cabY, 0)),
  );
  glandsStation.forEach((g, i) => {
    const toX = -0.03 + i * 0.02;
    station.add(
      tube(
        [
          g.clone(),
          g.clone().add(new THREE.Vector3(0, -0.12, -0.01)),
          new THREE.Vector3(toX, 0.42, -0.13),
          new THREE.Vector3(toX, 0.16, -0.1),
        ],
        0.0065,
        matCable,
        32,
      ),
    );
  });
  station.add(
    tube(
      [
        new THREE.Vector3(0.03, 0.14 + mastH - 0.05, -0.16),
        new THREE.Vector3(0.045, cabY + 0.4, -0.16),
        new THREE.Vector3(0.045, cabY - 0.3, -0.16),
        glandsStation[0]!.clone().add(new THREE.Vector3(0, -0.03, 0)),
      ],
      0.005,
      matCable,
      48,
    ),
  );

  station.updateMatrixWorld(true);
  group.updateMatrixWorld(true);
  const stationBase = new THREE.Vector3(0.02, 0.12, 0.05).applyMatrix4(station.matrix);

  /* —— Ductos en superficie: estación ↔ sensor de nivel y ↔ caudalímetro —— */
  const sensorGland = new THREE.Vector3(SENSOR_X, FLANGE_TOP, 0.0);
  const glandMesh = (p: THREE.Vector3) => {
    const g = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.045, 16), matCable);
    g.position.copy(p).add(new THREE.Vector3(0, 0.022, 0));
    add(g);
  };
  glandMesh(sensorGland);
  glandMesh(new THREE.Vector3(0.13, FLANGE_TOP, -0.15));
  const meterCableEnd = stationBase.clone().add(new THREE.Vector3(0.05, 0, 0.02));
  if (trayRoute) {
    // Ductos sujetos por detrás de la descarga (fuera de flanges y apoyos) hasta la estación.
    const trayY = PIPE_Y - 0.2;
    const trayZ = -0.16;
    const dropX = endX + 0.16;
    const run = (z: number) => [0.32, 0.9, 1.5, 2.1, 2.6, dropX - 0.12].map((x) => new THREE.Vector3(x, trayY, z));
    const descend = (z: number, end: THREE.Vector3) => [
      new THREE.Vector3(dropX + 0.01, trayY - 0.1, z - 0.01),
      new THREE.Vector3(dropX + 0.05, 0.12, z - 0.03),
      new THREE.Vector3(dropX + 0.2, 0.024, z - 0.07),
      end.clone().add(new THREE.Vector3(-0.22, 0, 0.04)).setY(0.024),
      end.clone(),
    ];
    add(
      tube(
        [
          sensorGland.clone().add(new THREE.Vector3(0, 0.04, 0)),
          new THREE.Vector3(SENSOR_X + 0.02, FLANGE_TOP + 0.13, -0.06),
          new THREE.Vector3(SENSOR_X + 0.12, trayY - 0.01, trayZ + 0.01),
          ...run(trayZ),
          ...descend(trayZ, stationBase),
        ],
        0.017,
        matConduit,
        320,
        0.25,
      ),
    );
    add(
      tube(
        [
          meterGlandA.clone().add(new THREE.Vector3(0, -0.03, 0)),
          new THREE.Vector3(METER_X - 0.06, PIPE_Y + 0.1, -0.12),
          new THREE.Vector3(METER_X + 0.02, trayY + 0.02, trayZ - 0.035),
          ...run(trayZ - 0.035).filter((p) => p.x > METER_X + 0.2),
          ...descend(trayZ - 0.035, meterCableEnd),
        ],
        0.015,
        matConduit,
        240,
        0.25,
      ),
    );
    for (const sx of supportXs) {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.1), matSteelCut);
      clamp.position.set(sx, trayY, -0.14);
      add(clamp);
    }
  } else {
    const toStation = (from: THREE.Vector3, t: number, lift = 0.022) =>
      from.clone().lerp(stationBase, t).setY(lift);
    const padExit = new THREE.Vector3(-0.12, 0.024, -0.7);
    add(
      tube(
        [
          sensorGland.clone().add(new THREE.Vector3(0, 0.04, 0)),
          new THREE.Vector3(SENSOR_X - 0.05, FLANGE_TOP + 0.13, -0.07),
          new THREE.Vector3(SENSOR_X - 0.12, FLANGE_TOP + 0.03, -0.22),
          new THREE.Vector3(-0.36, PAD_TOP + 0.03, -0.4),
          new THREE.Vector3(-0.26, PAD_TOP + 0.02, -0.58),
          padExit,
          toStation(padExit, 0.45),
          stationBase.clone(),
        ],
        0.017,
        matConduit,
        160,
        0.25,
      ),
    );
    const meterDrop = new THREE.Vector3(METER_X - 0.18, 0.024, -0.34);
    add(
      tube(
        [
          meterGlandA.clone().add(new THREE.Vector3(0, -0.03, 0)),
          new THREE.Vector3(METER_X - 0.07, PIPE_Y + 0.12, -0.14),
          new THREE.Vector3(METER_X - 0.11, PIPE_Y - 0.22, -0.2),
          new THREE.Vector3(METER_X - 0.15, 0.08, -0.27),
          meterDrop,
          toStation(meterDrop, 0.5),
          meterCableEnd,
        ],
        0.015,
        matConduit,
        200,
        0.25,
      ),
    );
  }
  add(
    tube(
      [
        new THREE.Vector3(0.13, FLANGE_TOP + 0.045, -0.15),
        new THREE.Vector3(0.18, FLANGE_TOP + 0.12, -0.24),
        new THREE.Vector3(0.26, PAD_TOP + 0.06, -0.44),
        new THREE.Vector3(0.36, PAD_TOP + 0.02, -0.56),
        new THREE.Vector3(0.44, 0.02, -0.66),
        new THREE.Vector3(0.5, -0.12, -0.76),
      ],
      0.015,
      matConduit,
      64,
      0.25,
    ),
  );

  /* —— Sombras de contacto: anclan apoyos, losa y estación al terreno —— */
  const blobTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.85)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return track(t);
  })();
  const blobMat = track(
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.55, fog: true }),
  );
  const blob = (x: number, z: number, w: number, d: number, rot = 0, opacity = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), opacity === 1 ? blobMat : blobMat.clone());
    if (opacity !== 1) (m.material as THREE.MeshBasicMaterial).opacity = 0.55 * opacity;
    m.rotation.set(-Math.PI / 2, 0, rot);
    m.position.set(x, 0.004, z);
    m.renderOrder = 1;
    group.add(m);
  };
  for (const sx of supportXs) blob(sx, 0, 0.5, 0.56);
  blob(0, -0.2, 1.75, 1.7, 0, 0.8);
  blob(stationAt.x, stationAt.z - 0.1, 0.9, 0.9, -stationYaw);
  if (mode === 'section') blob(endX + 0.16, 0, 0.5, 0.5);

  /* —— Pasto y piedras —— */
  const bladeA = new THREE.PlaneGeometry(0.36, 0.18);
  bladeA.translate(0, 0.09, 0);
  const bladeB = bladeA.clone().rotateY(Math.PI / 2);
  const bladeC = bladeA.clone().rotateY(Math.PI / 4);
  const tuftGeo = mergeGeometries([bladeA, bladeB, bladeC]);
  const tuftMat = track(
    new THREE.MeshStandardMaterial({
      map: tex.grassBlades,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.92,
      metalness: 0,
    }),
  );
  const tuftCount = opts.grassCount ?? (still ? 2600 : 700);
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  const rand = seeded(303);
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const col = new THREE.Color();
  const blocked = (x: number, z: number) => {
    if (Math.abs(x) < 0.66 && z > -0.7) return true;
    if (Math.abs(z) < 0.22 && x > -0.1 && x < endX + 0.35) return true;
    if (Math.hypot(x - stationAt.x, z - stationAt.z) < 0.42) return true;
    if (trayRoute && x > endX - 0.1 && x < stationAt.x + 0.2 && z > stationAt.z - 0.3 && z < 0.1) return true;
    if (tile) {
      if (x < tile.x0 + 0.05 || x > tile.x1 - 0.05 || z < tile.z0 + 0.05) return true;
      if (Math.abs(x - endX - 0.16) < 0.22 && z < 0 && z > -1.6) return true;
      if (x > basinBounds.x - 0.2 && x < basinBounds.z + 0.2 && z > basinBounds.y - 0.2 && z < basinBounds.w + 0.2) return true;
    }
    return false;
  };
  // Matas agrupadas en manchones, como el coirón del secano; no una grilla de puntos.
  const clumps = Array.from({ length: tile ? 60 : 150 }, () => {
    const r = 0.6 + Math.pow(rand(), 0.75) * (tile ? 6 : 14);
    const a = rand() * Math.PI * 2;
    return { x: Math.cos(a) * r * 1.35, z: Math.min(CUT_Z - 0.05, Math.sin(a) * r - 1.4), spread: 0.18 + rand() * 0.5 };
  });
  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;
  let placed = 0;
  let attempts = 0;
  while (placed < tuftCount && attempts++ < tuftCount * 20) {
    const edge = rand() < 0.26;
    let x: number;
    let z: number;
    if (edge) {
      x = tile ? tile.x0 + rand() * (tile.x1 - tile.x0) : (rand() - 0.5) * 22;
      z = CUT_Z - 0.03 - Math.pow(rand(), 2) * 0.5;
    } else {
      const c = clumps[Math.floor(rand() * clumps.length)]!;
      x = c.x + gauss() * c.spread * 1.4;
      z = Math.min(CUT_Z - 0.03, c.z + gauss() * c.spread);
    }
    if (blocked(x, z)) continue;
    const s = (edge ? 0.45 : 0.35) + rand() * 0.55;
    pos.set(x, 0, z);
    q.setFromEuler(new THREE.Euler((rand() - 0.5) * 0.25 + (edge ? 0.15 : 0), rand() * Math.PI, (rand() - 0.5) * 0.25));
    sc.set(s, s * (0.75 + rand() * 0.6), s);
    mtx.compose(pos, q, sc);
    tufts.setMatrixAt(placed, mtx);
    col.setHSL(0.11 + rand() * 0.06, 0.2 + rand() * 0.16, 0.44 + rand() * 0.2);
    tufts.setColorAt(placed, col);
    placed++;
  }
  tufts.count = placed;
  tufts.receiveShadow = true;
  tufts.castShadow = still;
  group.add(tufts);
  track(tuftGeo);

  const rockGeo = new THREE.IcosahedronGeometry(0.09, 2);
  const rp = rockGeo.attributes.position as THREE.BufferAttribute;
  const rr = seeded(404);
  for (let i = 0; i < rp.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(rp, i);
    v.multiplyScalar(0.75 + rr() * 0.4);
    rp.setXYZ(i, v.x, v.y * 0.62, v.z);
  }
  rockGeo.computeVertexNormals();
  const rockMat = track(
    new THREE.MeshStandardMaterial({
      color: '#8d8478',
      map: rep(tex.concreteMap, 0.6, 0.6),
      normalMap: rep(tex.concreteNormal, 0.6, 0.6),
      roughness: 0.9,
    }),
  );
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 14);
  let rockN = 0;
  for (let i = 0; i < 40 && rockN < 14; i++) {
    const x = tile ? tile.x0 + rr() * (tile.x1 - tile.x0) : (rr() - 0.5) * 9;
    const z = CUT_Z - 0.12 - rr() * 2.6;
    if (blocked(x, z)) continue;
    const s = 0.5 + rr() * 1.4;
    mtx.compose(new THREE.Vector3(x, 0.01, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rr() * 6, 0)), new THREE.Vector3(s, s, s));
    rocks.setMatrixAt(rockN++, mtx);
  }
  rocks.count = rockN;
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  group.add(rocks);

  /* —— Anclas —— */
  group.updateMatrixWorld(true);
  const world = (o: THREE.Object3D, local = new THREE.Vector3()) => o.localToWorld(local.clone());
  const anchors: SiteAnchors = {
    wellhead: new THREE.Vector3(0, FLANGE_TOP + 0.05, 0),
    valve: new THREE.Vector3(VALVE_X, PIPE_Y + 0.42, 0),
    meter: new THREE.Vector3(METER_X, PIPE_Y, 0),
    meterDisplay: new THREE.Vector3(METER_X, headY, 0.06),
    glass: new THREE.Vector3(GLASS_X, PIPE_Y, 0),
    logger: world(cabinet.group),
    antenna: world(cabinet.antennaTip),
    panel: world(panelTilt),
    column: new THREE.Vector3(0, (level + FLANGE_TOP) / 2, 0),
    level: new THREE.Vector3(0, level, CUT_Z),
    sensor: new THREE.Vector3(SENSOR_X, sensorTop - 0.14, 0),
    pump: new THREE.Vector3(0, (pumpBottom + headTop) / 2, 0),
    intake: new THREE.Vector3(0, (motorTop + intakeTop) / 2, 0),
    basin: new THREE.Vector3((basinBounds.x + basinBounds.z) / 2, -0.12, (basinBounds.y + basinBounds.w) / 2),
  };

  const update = (elapsed: number) => {
    shared.time.value = elapsed;
    cabinet.update(elapsed);
  };

  /** Tamaño de partículas proporcional a la altura del framebuffer (900 px de referencia). */
  const setPointScale = (framebufferHeight: number) => {
    pixelRatio.value = framebufferHeight / 900;
  };
  setPointScale(900);

  const dispose = () => {
    cabinet.dispose();
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry?.dispose();
    });
    for (const d of disposables) d.dispose();
  };

  return {
    group,
    shared,
    anchors,
    cabinet,
    waterSurface,
    waterFace,
    basinWater,
    pulseMaterials,
    update,
    setPointScale,
    dispose,
  };
}
