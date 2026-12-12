import * as THREE from 'three';
import {
  generateTextureCanvases,
  texturesFromCanvases,
  TEXTURE_KEYS,
} from '../../src/components/WellJourney/textures';
import { buildStage, configureRenderer } from '../../src/components/WellJourney/stage';
import { SHOTS, type Layer } from './shots';
import latoRegular from '../../src/assets/fonts/lato-latin-400-normal.woff2?url';
import latoBold from '../../src/assets/fonts/lato-latin-700-normal.woff2?url';
import latoBlack from '../../src/assets/fonts/lato-latin-900-normal.woff2?url';
import robotoRegular from '../../src/assets/fonts/roboto-latin-400-normal.woff2?url';
import robotoMedium from '../../src/assets/fonts/roboto-latin-500-normal.woff2?url';

declare global {
  interface Window {
    __done?: boolean;
    __error?: string;
    __meta?: unknown;
    __textures?: Record<string, string>;
  }
}

async function loadFonts() {
  const faces = [
    new FontFace('Lato', `url(${latoRegular})`, { weight: '400' }),
    new FontFace('Lato', `url(${latoBold})`, { weight: '700' }),
    new FontFace('Lato', `url(${latoBlack})`, { weight: '800 900' }),
    new FontFace('Roboto', `url(${robotoRegular})`, { weight: '400' }),
    new FontFace('Roboto', `url(${robotoMedium})`, { weight: '500 700' }),
  ];
  await Promise.all(faces.map((f) => f.load().then((ff) => document.fonts.add(ff))));
}

async function bakeTextures() {
  const canvases = generateTextureCanvases(0.5);
  const out: Record<string, string> = {};
  for (const key of TEXTURE_KEYS) out[key] = canvases[key].toDataURL('image/webp', 0.9);
  window.__textures = out;
}

async function render(name: string, layer: Layer, ssOverride: number | null) {
  const shot = SHOTS[name];
  if (!shot) throw new Error(`Shot desconocido: ${name}`);
  const ss = ssOverride ?? shot.ss;
  const W = Math.round(shot.width * ss);
  const H = Math.round(shot.height * ss);
  const canvas = document.getElementById('c') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  configureRenderer(renderer, 'still');
  if (shot.exposure) renderer.toneMappingExposure = shot.exposure;

  const tex = texturesFromCanvases(generateTextureCanvases(1), renderer.capabilities.getMaxAnisotropy());
  const stage = buildStage({
    renderer,
    tex,
    quality: 'still',
    mode: shot.mode,
    sky: shot.sky,
    well: shot.well ?? { depth: 5.4, level: -1.7 },
    tile: shot.tile,
    logoUrl: '/brand/logo-blanco.png',
    grassCount: shot.grassCount,
    clouds: shot.clouds,
  });
  const { scene, site, backdrop } = stage;
  const camera = shot.camera(W / H);

  if (layer === 'back') {
    for (const child of site.group.children) child.visible = child.name === 'Ground';
  }
  if (layer === 'front' || !shot.sky) {
    backdrop.visible = false;
    renderer.setClearColor(0x000000, 0);
  }
  if (layer === 'front') {
    const ground = site.group.getObjectByName('Ground') as THREE.Mesh;
    const mat = ground.material as THREE.MeshStandardMaterial;
    const prev = mat.onBeforeCompile;
    mat.transparent = true;
    mat.onBeforeCompile = (shader, r) => {
      prev.call(mat, shader, r);
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `diffuseColor.a *= 1.0 - smoothstep(9.0, 17.0, length(vGWorld.xz - vec2(0.8, -1.0)));
        #include <opaque_fragment>`,
      );
    };
    mat.customProgramCacheKey = () => 'ground-front-fade';
    mat.needsUpdate = true;
  }

  site.setPointScale(H);
  stage.update(shot.time ?? 6.4);
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
  renderer.render(scene, camera);

  const anchors: Record<string, [number, number]> = {};
  for (const key of shot.anchors ?? []) {
    const v = site.anchors[key].clone().project(camera);
    anchors[key] = [+((v.x * 0.5 + 0.5) * 100).toFixed(2), +((1 - (v.y * 0.5 + 0.5)) * 100).toFixed(2)];
  }
  window.__meta = { shot: name, layer, width: W, height: H, outWidth: shot.width, outHeight: shot.height, anchors };
}

async function main() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot') ?? 'hero-wide';
  const layer = (params.get('layer') ?? 'full') as Layer;
  const ss = params.get('ss');
  await loadFonts();
  if (shot === 'textures') await bakeTextures();
  else await render(shot, layer, ss ? Number(ss) : null);
  window.__done = true;
}

main().catch((err: unknown) => {
  window.__error = err instanceof Error ? `${err.message}\n${err.stack}` : String(err);
  window.__done = true;
});
