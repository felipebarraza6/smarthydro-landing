import * as THREE from 'three';
import { JOURNEY_KEYS, JOURNEY_WELL, type JourneyKey } from './journeyPath';
import { buildStage, CLOUDS_JOURNEY, configureRenderer } from './stage';
import { loadTextureSet } from './textures';
import type { SiteAnchors } from './WellSite';

/** Reloj inicial igual al del póster (scripts/render), así el primer cuadro en vivo coincide. */
const POSTER_TIME = 6.4;
/** El póster se rindió a 16:9; en pantallas más anchas se conserva su ancho de encuadre ("cover"). */
const POSTER_ASPECT = 16 / 9;
const DAMPING = 4.2;

export type CalloutKey = keyof SiteAnchors;

export type JourneyFrame = {
  /** Progreso amortiguado (0–1) que efectivamente muestra la cámara. */
  progress: number;
  /** Posición en pantalla (px CSS) de cada ancla pedida; null si queda detrás de la cámara. */
  points: Partial<Record<CalloutKey, { x: number; y: number } | null>>;
};

export type JourneyScene = {
  setProgress: (p: number) => void;
  setPointer: (clientX: number, clientY: number) => void;
  clearPointer: () => void;
  setActive: (active: boolean) => void;
  resize: () => void;
  dispose: () => void;
};

type Options = {
  canvas: HTMLCanvasElement;
  callouts: CalloutKey[];
  onFrame: (frame: JourneyFrame) => void;
  onFirstFrame: () => void;
  onLost: () => void;
};

const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Progreso del scroll → parámetro de la ruta, con llegada y salida suaves en cada encuadre. */
function pathAt(keys: JourneyKey[], p: number) {
  const last = keys.length - 1;
  for (let i = 0; i < last; i++) {
    const a = keys[i]!;
    const b = keys[i + 1]!;
    if (p <= b.at || i === last - 1) {
      const t = smootherstep(THREE.MathUtils.clamp((p - a.at) / (b.at - a.at), 0, 1));
      return { u: (i + t) / last, fov: THREE.MathUtils.lerp(a.fov, b.fov, t) };
    }
  }
  return { u: 1, fov: keys[last]!.fov };
}

const yieldToMain = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function createSignalRings(origin: THREE.Vector3) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uStrength: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mv.xy += position.xy;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        float d = length(vUv);
        float a = 0.0;
        for (int i = 0; i < 3; i++) {
          float r = fract(uTime * 0.42 + float(i) / 3.0);
          float w = 0.018 + r * 0.03;
          a += smoothstep(w, 0.0, abs(d - r)) * (1.0 - r) * (1.0 - r);
        }
        a *= smoothstep(1.0, 0.82, d) * uStrength;
        gl_FragColor = vec4(vec3(0.84, 0.86, 0.35) * a, a);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), material);
  mesh.position.copy(origin);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

export async function createJourneyScene(o: Options): Promise<JourneyScene> {
  const { canvas } = o;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    stencil: false,
  });
  configureRenderer(renderer, 'live');
  renderer.shadowMap.autoUpdate = false;

  const tex = await loadTextureSet('/textures', Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  await yieldToMain();

  const stage = buildStage({
    renderer,
    tex,
    quality: 'live',
    mode: 'section',
    sky: true,
    well: JOURNEY_WELL,
    logoUrl: '/brand/logo-blanco.png',
    shadowMapSize: 2048,
    clouds: CLOUDS_JOURNEY,
  });
  await yieldToMain();

  const { scene, site } = stage;
  const camera = new THREE.PerspectiveCamera(JOURNEY_KEYS[0]!.fov, 16 / 9, 0.05, 420);
  const posCurve = new THREE.CatmullRomCurve3(
    JOURNEY_KEYS.map((k) => new THREE.Vector3(...k.pos)),
    false,
    'centripetal',
  );
  const targetCurve = new THREE.CatmullRomCurve3(
    JOURNEY_KEYS.map((k) => new THREE.Vector3(...k.target)),
    false,
    'centripetal',
  );

  const rings = createSignalRings(site.anchors.antenna);
  scene.add(rings);

  let width = 1;
  let height = 1;
  let baseFov = JOURNEY_KEYS[0]!.fov;
  const tmpTarget = new THREE.Vector3();

  const placeCamera = (p: number) => {
    const { u, fov } = pathAt(JOURNEY_KEYS, p);
    posCurve.getPoint(u, camera.position);
    targetCurve.getPoint(u, tmpTarget);
    camera.lookAt(tmpTarget);
    baseFov = fov;
    const aspect = width / height;
    camera.aspect = aspect;
    camera.fov =
      aspect > POSTER_ASPECT
        ? THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(THREE.MathUtils.degToRad(baseFov) / 2) * POSTER_ASPECT) / aspect))
        : baseFov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };

  let dprCap = Math.min(window.devicePixelRatio || 1, 1.5);
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    renderer.setPixelRatio(dprCap);
    renderer.setSize(width, height, false);
    site.setPointScale(height * dprCap);
  };
  resize();

  let target = 0;
  let shown = 0;
  placeCamera(0);
  stage.update(POSTER_TIME);

  if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
  else renderer.compile(scene, camera);
  renderer.shadowMap.needsUpdate = true;

  /* —— Interacción con el agua —— */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const waterTargets = [site.waterSurface, site.waterFace, site.basinWater].filter(Boolean) as THREE.Mesh[];
  let pointerDirty = false;
  let pointerOn = false;
  const lastRipple = { surface: new THREE.Vector3(1e3, 0, 0), face: new THREE.Vector3(1e3, 0, 0), time: -10 };

  const probeWater = (elapsed: number) => {
    pointerDirty = false;
    if (!pointerOn) return;
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(waterTargets, false)[0];
    if (!hit) return;
    const onFace = hit.object === site.waterFace;
    const ref = onFace ? lastRipple.face : lastRipple.surface;
    if (elapsed - lastRipple.time < 0.28 && hit.point.distanceTo(ref) < 0.14) return;
    ref.copy(hit.point);
    lastRipple.time = elapsed;
    if (onFace) site.shared.faceRipple.value.set(hit.point.x, hit.point.y, 1, elapsed);
    else site.shared.surfaceRipple.value.set(hit.point.x, hit.point.z, 1, elapsed);
  };

  /* —— Bucle —— */
  const clock = new THREE.Timer();
  let elapsed = POSTER_TIME;
  let active = false;
  let firstFrame = true;
  let slowFrames = 0;
  let sampled = 0;
  const projected = new THREE.Vector3();

  const frame = () => {
    clock.update();
    const dt = Math.min(clock.getDelta(), 1 / 20);
    elapsed += dt;
    const k = 1 - Math.exp(-dt * DAMPING);
    shown = Math.abs(target - shown) < 1e-5 ? target : shown + (target - shown) * k;
    placeCamera(shown);

    const signal = THREE.MathUtils.smoothstep(shown, 0.82, 0.97);
    (rings.material as THREE.ShaderMaterial).uniforms.uTime!.value = elapsed;
    (rings.material as THREE.ShaderMaterial).uniforms.uStrength!.value = 0.25 + signal * 0.75;
    site.cabinet.setSignalPulse(true, (elapsed % 2.4) / 2.4);
    stage.update(elapsed);
    if (pointerDirty) probeWater(elapsed);

    renderer.render(scene, camera);

    const points: JourneyFrame['points'] = {};
    for (const key of o.callouts) {
      projected.copy(site.anchors[key]).project(camera);
      points[key] =
        projected.z > 1
          ? null
          : { x: (projected.x * 0.5 + 0.5) * width, y: (1 - (projected.y * 0.5 + 0.5)) * height };
    }
    o.onFrame({ progress: shown, points });

    if (firstFrame) {
      firstFrame = false;
      o.onFirstFrame();
    } else if (sampled < 90) {
      // Si la GPU no sostiene ~45 fps, baja la densidad de píxeles una vez.
      sampled++;
      if (dt > 1 / 45) slowFrames++;
      if (sampled === 90 && slowFrames > 45 && dprCap > 1) {
        dprCap = 1;
        resize();
      }
    }
  };

  const setActive = (on: boolean) => {
    if (on === active) return;
    active = on;
    if (on) {
      clock.reset();
      renderer.setAnimationLoop(frame);
    } else renderer.setAnimationLoop(null);
  };

  const onLost = (e: Event) => {
    e.preventDefault();
    setActive(false);
    o.onLost();
  };
  canvas.addEventListener('webglcontextlost', onLost);

  return {
    setProgress: (p) => {
      target = THREE.MathUtils.clamp(p, 0, 1);
    },
    setPointer: (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      pointerOn = true;
      pointerDirty = true;
    },
    clearPointer: () => {
      pointerOn = false;
    },
    setActive,
    resize,
    dispose: () => {
      setActive(false);
      canvas.removeEventListener('webglcontextlost', onLost);
      rings.geometry.dispose();
      (rings.material as THREE.Material).dispose();
      stage.dispose();
      for (const t of Object.values(tex)) t.dispose();
      renderer.dispose();
    },
  };
}
