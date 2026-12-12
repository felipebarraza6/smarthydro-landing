import * as THREE from 'three';
import { seeded } from './textures';

/**
 * Nube volumétrica por raymarching dentro de una caja: forma de cúmulo por blobs, erosión con
 * ruido Worley 3D (coliflor), luz solar con absorción de Beer + dispersión múltiple aproximada
 * y ambiente de cielo/suelo. En stills usa más pasos; en vivo, menos y sin detalle fino.
 */

const MAX_BLOBS = 24;
let noiseCache: THREE.Data3DTexture | null = null;

/** Ruido Worley 3D teselable invertido (R: base 4/8/16 celdas, G: detalle 8/16/32 celdas). */
export function cloudNoiseTexture(size = 64): THREE.Data3DTexture {
  if (noiseCache && noiseCache.image.width === size) return noiseCache;
  const rand = seeded(913);
  const n3 = size * size * size;
  const worley = (cells: number) => {
    const pts = new Float32Array(cells * cells * cells * 3);
    for (let i = 0; i < pts.length; i++) pts[i] = rand();
    const out = new Float32Array(n3);
    const scale = cells / size;
    let idx = 0;
    for (let z = 0; z < size; z++) {
      const pz = (z + 0.5) * scale;
      const cz = Math.floor(pz);
      for (let y = 0; y < size; y++) {
        const py = (y + 0.5) * scale;
        const cy = Math.floor(py);
        for (let x = 0; x < size; x++) {
          const px = (x + 0.5) * scale;
          const cx = Math.floor(px);
          let best = 9;
          for (let dz = -1; dz <= 1; dz++) {
            const nz = cz + dz;
            const wz = ((nz % cells) + cells) % cells;
            for (let dy = -1; dy <= 1; dy++) {
              const ny = cy + dy;
              const wy = ((ny % cells) + cells) % cells;
              for (let dx = -1; dx <= 1; dx++) {
                const nx = cx + dx;
                const wx = ((nx % cells) + cells) % cells;
                const o = ((wz * cells + wy) * cells + wx) * 3;
                const fx = nx + pts[o]! - px;
                const fy = ny + pts[o + 1]! - py;
                const fz = nz + pts[o + 2]! - pz;
                const d = fx * fx + fy * fy + fz * fz;
                if (d < best) best = d;
              }
            }
          }
          out[idx++] = Math.min(1, Math.sqrt(best));
        }
      }
    }
    return out;
  };
  const w4 = worley(4);
  const w8 = worley(8);
  const w16 = worley(16);
  const w32 = worley(32);
  const data = new Uint8Array(n3 * 4);
  for (let i = 0; i < n3; i++) {
    const base = 1 - (w4[i]! * 0.625 + w8[i]! * 0.25 + w16[i]! * 0.125);
    const detail = 1 - (w8[i]! * 0.625 + w16[i]! * 0.25 + w32[i]! * 0.125);
    data[i * 4] = Math.round(THREE.MathUtils.clamp((base - 0.25) / 0.7, 0, 1) * 255);
    data[i * 4 + 1] = Math.round(THREE.MathUtils.clamp((detail - 0.25) / 0.7, 0, 1) * 255);
    data[i * 4 + 2] = 0;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.Data3DTexture(data, size, size, size);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  noiseCache = tex;
  return tex;
}

const vertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const fragment = /* glsl */ `
  precision highp float;
  precision highp sampler3D;
  #define MAX_BLOBS ${MAX_BLOBS}
  uniform sampler3D uNoise;
  uniform vec3 uCenter;
  uniform vec3 uHalf;
  uniform vec4 uBlobs[MAX_BLOBS];
  uniform int uBlobCount;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uAmbTop;
  uniform vec3 uAmbBottom;
  uniform vec3 uHaze;
  uniform float uHazeAmount;
  uniform float uTime;
  uniform float uDensity;
  uniform float uSigma;
  uniform float uCoverage;
  uniform float uNoiseScale;
  uniform float uDetailScale;
  uniform float uDetail;
  uniform float uFlatBase;
  uniform float uSlab;
  uniform vec3 uStretch;
  varying vec3 vWorld;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec2 boxHit(vec3 ro, vec3 rd) {
    vec3 inv = 1.0 / rd;
    vec3 t0 = (-uHalf - ro) * inv;
    vec3 t1 = (uHalf - ro) * inv;
    vec3 tn = min(t0, t1);
    vec3 tf = max(t0, t1);
    return vec2(max(max(tn.x, tn.y), tn.z), min(min(tf.x, tf.y), tf.z));
  }

  float shape(vec3 p) {
    float s = 0.0;
    if (uSlab > 0.5) {
      float y = p.y / (uHalf.y * 0.62);
      s = 1.0 - y * y;
    } else {
      for (int i = 0; i < MAX_BLOBS; i++) {
        if (i >= uBlobCount) break;
        vec4 b = uBlobs[i];
        vec3 d = (p - b.xyz) / b.w;
        s += max(0.0, 1.0 - dot(d, d));
      }
      s = min(s, 1.0);
    }
    float base = smoothstep(-uHalf.y * uFlatBase, -uHalf.y * (uFlatBase - 0.16), p.y);
    vec3 edge = smoothstep(uHalf, uHalf * 0.82, abs(p));
    return s * base * edge.x * edge.y * edge.z;
  }

  float density(vec3 p, float detail) {
    float s = shape(p);
    if (s <= 0.0) return 0.0;
    vec3 wind = vec3(uTime * 0.012, 0.0, uTime * 0.004);
    float billow = texture(uNoise, p * uStretch * uNoiseScale + wind).r;
    billow = smoothstep(0.08, 0.92, billow);
    float lo = (1.0 - billow) * uCoverage;
    float d = clamp((s - lo) / max(1.0 - lo, 1e-3), 0.0, 1.0);
    if (detail > 0.0 && d > 0.0) {
      float det = texture(uNoise, p * uStretch * uDetailScale + wind * 2.0).g;
      d = clamp(d - (1.0 - det) * detail * (1.0 - d * 0.7), 0.0, 1.0);
    }
    return d * uDensity;
  }

  float lightDepth(vec3 p) {
    float stepL = uHalf.y * 0.85 / float(LIGHT_STEPS);
    float acc = 0.0;
    vec3 q = p;
    for (int i = 0; i < LIGHT_STEPS; i++) {
      q += uSunDir * stepL * (1.0 + float(i) * 0.35);
      acc += density(q, 0.0) * stepL * (1.0 + float(i) * 0.35);
    }
    return acc;
  }

  float hg(float c, float g) {
    float g2 = g * g;
    return (1.0 - g2) / (4.0 * 3.14159265 * pow(1.0 + g2 - 2.0 * g * c, 1.5));
  }

  void main() {
    vec3 ro = cameraPosition - uCenter;
    vec3 rd = normalize(vWorld - cameraPosition);
    vec2 t = boxHit(ro, rd);
    t.x = max(t.x, 0.0);
    if (t.y <= t.x) discard;
    float stepS = (t.y - t.x) / float(STEPS);
    float jitter = hash12(gl_FragCoord.xy);
    float cosT = dot(rd, uSunDir);
    float phase = mix(hg(cosT, 0.55), hg(cosT, -0.3), 0.45) * 12.566;
    float T = 1.0;
    vec3 col = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      vec3 p = ro + rd * (t.x + (float(i) + jitter) * stepS);
      float d = density(p, uDetail);
      if (d > 0.003) {
        float od = lightDepth(p);
        float ms = exp(-uSigma * od) + 0.2 * exp(-uSigma * od * 0.3) + 0.06 * exp(-uSigma * od * 0.08);
        float h = clamp((p.y + uHalf.y * 0.55) / (uHalf.y * 1.45), 0.0, 1.0);
        vec3 amb = mix(uAmbBottom, uAmbTop, h * h * (3.0 - 2.0 * h));
        vec3 S = uSunColor * ms * (0.55 + 0.45 * phase) + amb;
        float a = 1.0 - exp(-uSigma * d * stepS);
        col += T * a * S;
        T *= 1.0 - a;
        if (T < 0.008) break;
      }
    }
    float alpha = 1.0 - T;
    if (alpha < 0.004) discard;
    col /= alpha;
    col = mix(col, uHaze, uHazeAmount);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export type VolumeCloudOptions = {
  center: THREE.Vector3;
  half: THREE.Vector3;
  seed: number;
  sunDir: THREE.Vector3;
  kind: 'cumulus' | 'stratus';
  quality: 'still' | 'live';
  density?: number;
  coverage?: number;
  sunColor?: string;
  sunIntensity?: number;
  ambTop?: string;
  ambBottom?: string;
  haze?: string;
  hazeAmount?: number;
};

export type VolumeCloud = {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  update: (elapsed: number) => void;
  dispose: () => void;
};

/** Cúmulo: domo principal, hombros, colas bajas y torres; se suman como metaballs antes de erosionar. */
function cumulusBlobs(rand: () => number, h: THREE.Vector3) {
  const b = -h.y * 0.5;
  const j = () => (rand() - 0.5) * 0.08;
  const defs: [number, number, number, number][] = [
    [0, 0.36, 0, 0.78],
    [-0.44, 0.22, 0.12, 0.6],
    [0.42, 0.24, -0.1, 0.62],
    [-0.76, 0.08, 0, 0.4],
    [0.78, 0.1, 0.05, 0.42],
    [0.12, 0.78, -0.05, 0.46],
    [-0.2, 0.64, 0.12, 0.42],
    [0.34, 0.56, 0.1, 0.36],
    [-0.55, 0.42, -0.1, 0.34],
  ];
  return defs.map(([x, y, z, r]) => {
    const rr = Math.min(h.y * r, h.z * 0.92);
    return new THREE.Vector4((x + j()) * h.x, b + (y + j()) * h.y, (z + j()) * h.z, rr);
  });
}

export function createVolumeCloud(o: VolumeCloudOptions): VolumeCloud {
  const rand = seeded(o.seed);
  const blobs = o.kind === 'cumulus' ? cumulusBlobs(rand, o.half) : [];
  const blobCount = blobs.length;
  while (blobs.length < MAX_BLOBS) blobs.push(new THREE.Vector4(0, 0, 0, 0.0001));
  const still = o.quality === 'still';
  const sun = new THREE.Color(o.sunColor ?? '#fff0dc').multiplyScalar(o.sunIntensity ?? 1.45);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uNoise: { value: cloudNoiseTexture(still ? 96 : 48) },
      uCenter: { value: o.center.clone() },
      uHalf: { value: o.half.clone() },
      uBlobs: { value: blobs },
      uBlobCount: { value: blobCount },
      uSunDir: { value: o.sunDir.clone().normalize() },
      uSunColor: { value: sun },
      uAmbTop: { value: new THREE.Color(o.ambTop ?? '#9fb3dc').multiplyScalar(0.42) },
      uAmbBottom: { value: new THREE.Color(o.ambBottom ?? '#6e6a78').multiplyScalar(0.26) },
      uHaze: { value: new THREE.Color(o.haze ?? '#c9c3c8') },
      uHazeAmount: { value: o.hazeAmount ?? 0.12 },
      uTime: { value: 0 },
      uDensity: { value: o.density ?? (o.kind === 'cumulus' ? 2.6 : 1) },
      uSigma: { value: o.kind === 'cumulus' ? 0.85 : 0.5 },
      uCoverage: { value: o.coverage ?? (o.kind === 'cumulus' ? 0.7 : 0.86) },
      uNoiseScale: { value: o.kind === 'cumulus' ? 1 / (o.half.y * 1.5) : 1 / (o.half.y * 4) },
      uDetailScale: { value: o.kind === 'cumulus' ? 1 / (o.half.y * 0.45) : 1 / (o.half.y * 1.2) },
      uDetail: { value: still ? 0.3 : 0 },
      uFlatBase: { value: o.kind === 'cumulus' ? 0.5 : 0.95 },
      uSlab: { value: o.kind === 'stratus' ? 1 : 0 },
      uStretch: { value: o.kind === 'stratus' ? new THREE.Vector3(0.32, 1, 0.6) : new THREE.Vector3(1, 1, 1) },
    },
    defines: { STEPS: still ? 112 : 36, LIGHT_STEPS: still ? 6 : 3 },
    vertexShader: vertex,
    fragmentShader: fragment,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(o.half.x * 2, o.half.y * 2, o.half.z * 2), material);
  mesh.position.copy(o.center);
  mesh.renderOrder = -5;
  mesh.name = `VolumeCloud-${o.kind}`;
  return {
    mesh,
    material,
    update: (elapsed) => {
      material.uniforms.uTime!.value = elapsed;
    },
    dispose: () => {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
