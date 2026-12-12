import * as THREE from 'three';
import { JOURNEY_KEYS, JOURNEY_WELL } from '../../src/components/WellJourney/journeyPath';
import type { SiteAnchors } from '../../src/components/WellJourney/WellSite';
import { CLOUDS_JOURNEY, type CloudLayout } from '../../src/components/WellJourney/stage';

export type Layer = 'full' | 'back' | 'front';

export type ShotDef = {
  /** Tamaño final (px). El render se hace a width·ss × height·ss y se reduce con Lanczos. */
  width: number;
  height: number;
  ss: number;
  mode: 'section' | 'tile';
  sky: boolean;
  layers: Layer[];
  camera: (aspect: number) => THREE.Camera;
  anchors?: (keyof SiteAnchors)[];
  well?: { depth: number; level: number; table?: number };
  tile?: { x0: number; x1: number; z0: number; bottom: number };
  time?: number;
  exposure?: number;
  grassCount?: number;
  clouds?: CloudLayout | null;
};

type V3 = [number, number, number];

/** Cámara a nivel con descentramiento óptico (shift): verticales rectas y horizonte donde lo pide el layout. */
const persp =
  (fov: number, pos: V3, target: V3, shiftY = 0, shiftX = 0) =>
  (aspect: number) => {
    const c = new THREE.PerspectiveCamera(fov, aspect, 0.05, 420);
    c.position.set(...pos);
    c.lookAt(...target);
    if (shiftY || shiftX) {
      c.setViewOffset(1000 * aspect, 1000, shiftX * 1000 * aspect, shiftY * 1000, 1000 * aspect, 1000);
    }
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
    return c;
  };

const ortho =
  (halfH: number, dir: V3, target: V3) =>
  (aspect: number) => {
    const c = new THREE.OrthographicCamera(-halfH * aspect, halfH * aspect, halfH, -halfH, 0.1, 200);
    const d = new THREE.Vector3(...dir).normalize().multiplyScalar(60);
    c.position.set(target[0] + d.x, target[1] + d.y, target[2] + d.z);
    c.lookAt(...target);
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
    return c;
  };

const k0 = JOURNEY_KEYS[0]!;
/** En el hero el nivel dinámico queda más alto para que el agua entre en cuadro. */
const HERO_WELL = { depth: 5.4, level: -1.15, table: -0.85 };

export const SHOTS: Record<string, ShotDef> = {
  'hero-wide': {
    width: 2560,
    height: 1440,
    ss: 1.5,
    mode: 'section',
    sky: true,
    layers: ['full', 'back', 'front'],
    camera: persp(29, [2.6, 1.0, 12.4], [1.2, 1.0, 0], 0.09, -0.17),
    well: HERO_WELL,
  },
  'hero-mid': {
    width: 1600,
    height: 1200,
    ss: 1.5,
    mode: 'section',
    sky: true,
    layers: ['full'],
    camera: persp(38, [2.6, 1.0, 12.4], [1.2, 1.0, 0], 0.1, -0.16),
    well: HERO_WELL,
  },
  'hero-tall': {
    width: 1080,
    height: 1920,
    ss: 1.5,
    mode: 'section',
    sky: true,
    layers: ['full'],
    camera: persp(46, [2.0, 0.6, 17.0], [2.0, 0.6, 0], -0.22),
    well: HERO_WELL,
    clouds: null,
  },
  'journey-poster': {
    width: 1920,
    height: 1080,
    ss: 1.25,
    mode: 'section',
    sky: true,
    layers: ['full'],
    camera: persp(k0.fov, k0.pos, k0.target),
    well: JOURNEY_WELL,
    clouds: CLOUDS_JOURNEY,
  },
  cutaway: {
    width: 1200,
    height: 1600,
    ss: 1.5,
    mode: 'section',
    sky: true,
    layers: ['full'],
    camera: persp(20, [1.9, -1.35, 25], [1.75, -1.45, 0]),
    clouds: null,
    anchors: ['wellhead', 'meter', 'meterDisplay', 'valve', 'logger', 'antenna', 'column', 'level', 'sensor', 'pump', 'intake'],
    well: JOURNEY_WELL,
  },
  iso: {
    width: 2400,
    height: 1600,
    ss: 1.25,
    mode: 'tile',
    sky: false,
    layers: ['full'],
    camera: ortho(4.3, [0.62, 0.5, 0.62], [0.9, -0.95, -1.5]),
    anchors: ['meter', 'meterDisplay', 'logger', 'antenna', 'wellhead', 'level', 'sensor', 'pump', 'basin', 'glass'],
    well: { depth: 3.4, level: -1.1, table: -0.86 },
    tile: { x0: -3.1, x1: 5.25, z0: -3.7, bottom: 3.75 },
    grassCount: 1500,
  },
};
