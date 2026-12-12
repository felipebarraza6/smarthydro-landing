import * as THREE from 'three';
import { createRidge, createSkyDome, createSkyEnvironment, SUNSET } from './Sky';
import { createVolumeCloud, type VolumeCloud } from './VolumeCloud';
import { buildWellSite, type SiteHandle, type SiteOptions } from './WellSite';
import type { TextureSet } from './textures';

/** Sol bajo de tarde desde la derecha: rasante sobre el corte, sombras largas hacia la izquierda. */
export const SUN_DIR = new THREE.Vector3(0.86, 0.34, 0.42).normalize();

type V3 = [number, number, number];
export type CloudLayout = { cumulus: V3; cumulusHalf: V3 };
/** Cúmulo al centro-derecha del encuadre del hero, fuera del cuadrante del titular. */
export const CLOUDS_HERO: CloudLayout = { cumulus: [-3.6, 11.5, -67.4], cumulusHalf: [14, 6, 7] };
/** En el recorrido queda fuera del primer encuadre y aparece detrás de la antena en la etapa de señal. */
export const CLOUDS_JOURNEY: CloudLayout = { cumulus: [34, 8, -66], cumulusHalf: [14, 6, 7] };
export const FOG_COLOR = '#a8a0a2';

export type StageOptions = {
  renderer: THREE.WebGLRenderer;
  tex: TextureSet;
  quality: 'still' | 'live';
  mode: SiteOptions['mode'];
  sky: boolean;
  well: { depth: number; level: number; table?: number };
  tile?: SiteOptions['tile'];
  logoUrl?: string;
  shadowMapSize?: number;
  grassCount?: number;
  /** `null` deja el cielo limpio (p. ej. móvil, donde el titular ocupa el cielo). */
  clouds?: CloudLayout | null;
  station?: Pick<SiteOptions, 'stationAt' | 'stationYaw' | 'panelYaw'>;
};

export type Stage = {
  scene: THREE.Scene;
  site: SiteHandle;
  backdrop: THREE.Group;
  sun: THREE.DirectionalLight;
  sunWorld: THREE.Vector3;
  clouds: VolumeCloud[];
  exhibit: THREE.SpotLight;
  update: (elapsed: number) => void;
  dispose: () => void;
};

export function configureRenderer(renderer: THREE.WebGLRenderer, quality: 'still' | 'live') {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  if (quality === 'live') renderer.shadowMap.autoUpdate = true;
}

export function buildStage(o: StageOptions): Stage {
  const scene = new THREE.Scene();
  const still = o.quality === 'still';
  scene.fog = o.sky ? new THREE.Fog(FOG_COLOR, 10, 150) : null;
  scene.environment = createSkyEnvironment(o.renderer, SUN_DIR, SUNSET);
  scene.environmentIntensity = 0.7;

  const backdrop = new THREE.Group();
  backdrop.name = 'Backdrop';
  const clouds: VolumeCloud[] = [];
  if (o.sky) {
    backdrop.add(createSkyDome(SUN_DIR, SUNSET, true));
    // Cordillera alta al centro-derecha; baja hacia la izquierda, donde va el titular.
    const andes = (x: number) => 0.38 + 0.62 * THREE.MathUtils.smoothstep(x, -70, -10);
    backdrop.add(
      createRidge({ width: 560, z: -135, height: 27, base: -2, seed: 7, color: '#8290ad', top: '#97a3bd', snow: '#e9ecf3', snowLine: 0.5, envelope: andes }),
      createRidge({ width: 360, z: -82, height: 7.5, base: -1.5, seed: 19, color: '#56607a', top: '#67718b', envelope: (x) => 0.55 + 0.45 * THREE.MathUtils.smoothstep(x, -60, 0) }),
    );
    const layout = o.clouds === undefined ? CLOUDS_HERO : o.clouds;
    if (layout) clouds.push(
      createVolumeCloud({
        kind: 'cumulus',
        quality: o.quality,
        seed: 5,
        sunDir: SUN_DIR,
        center: new THREE.Vector3(...layout.cumulus),
        half: new THREE.Vector3(...layout.cumulusHalf),
        hazeAmount: 0.1,
      }),
    );
    for (const c of clouds) backdrop.add(c.mesh);
  }
  scene.add(backdrop);

  const sun = new THREE.DirectionalLight('#ffd2a0', 3.3);
  sun.position.copy(SUN_DIR).multiplyScalar(30);
  sun.target.position.set(0.6, 0, -0.6);
  sun.castShadow = true;
  const size = o.shadowMapSize ?? (still ? 4096 : 2048);
  sun.shadow.mapSize.set(size, size);
  const sc = sun.shadow.camera;
  sc.left = -7;
  sc.right = 7;
  sc.top = 6;
  sc.bottom = -6;
  sc.near = 4;
  sc.far = 70;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = still ? 4 : 2;
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight('#9fb2dc', '#4e4336', 0.55);
  scene.add(hemi);
  const rim = new THREE.DirectionalLight('#9fbfff', 0.55);
  rim.position.set(-6, 5, -7);
  scene.add(rim);

  const exhibit = new THREE.SpotLight('#e4f2ff', 30, 0, 0.42, 0.95, 2);
  exhibit.position.set(0.7, -0.4, 6.2);
  exhibit.target.position.set(0, -2.9, 0);
  scene.add(exhibit, exhibit.target);

  const site = buildWellSite({
    tex: o.tex,
    mode: o.mode,
    quality: o.quality,
    logoUrl: o.logoUrl,
    depth: o.well.depth,
    level: o.well.level,
    table: o.well.table,
    tile: o.tile,
    grassCount: o.grassCount,
    ...o.station,
  });
  scene.add(site.group);

  const sunWorld = SUN_DIR.clone().multiplyScalar(140);

  const update = (elapsed: number) => {
    site.update(elapsed);
    for (const c of clouds) c.update(elapsed);
  };

  const dispose = () => {
    site.dispose();
    scene.environment?.dispose();
    backdrop.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
  };

  return { scene, site, backdrop, sun, sunWorld, clouds, exhibit, update, dispose };
}
