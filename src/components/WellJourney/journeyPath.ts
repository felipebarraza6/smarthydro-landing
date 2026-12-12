/**
 * Ruta de cámara del recorrido. La comparten la escena en vivo y el harness de render,
 * así el póster estático coincide con el primer cuadro del 3D y el fundido no salta.
 * Orden del descenso: caudalímetro en superficie → columna → nivel con sensor → bomba → señal.
 */

export type Vec3 = [number, number, number];

export type JourneyKey = {
  id: 'superficie' | 'caudalimetro' | 'columna' | 'nivel' | 'bomba' | 'senal';
  /** Progreso del scroll (0–1) en que la cámara llega a este encuadre. */
  at: number;
  pos: Vec3;
  target: Vec3;
  fov: number;
};

export const JOURNEY_KEYS: JourneyKey[] = [
  { id: 'superficie', at: 0, pos: [4.4, 2.15, 10.6], target: [1.7, 0.35, 0], fov: 30 },
  { id: 'caudalimetro', at: 0.2, pos: [2.8, 1.25, 2.55], target: [1.72, 0.92, 0], fov: 32 },
  { id: 'columna', at: 0.4, pos: [0.66, -0.3, 3.15], target: [0.0, -0.92, 0], fov: 34 },
  { id: 'nivel', at: 0.6, pos: [0.22, -1.6, 2.6], target: [-0.1, -2.2, 0], fov: 34 },
  { id: 'bomba', at: 0.8, pos: [0.44, -3.82, 2.8], target: [0.0, -4.42, 0], fov: 34 },
  { id: 'senal', at: 1, pos: [1.1, 2.3, 6.6], target: [3.4, 1.35, -0.6], fov: 34 },
];

/** Geometría del pozo usada por el recorrido, el póster y el corte. */
export const JOURNEY_WELL = { depth: 5.4, level: -1.7, table: -1.32 } as const;
