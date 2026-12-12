import * as THREE from 'three';

/**
 * Texturas procedurales del sitio (suelo, estratos, metales, hormigón, agua).
 * Se generan en el harness de render (scripts/render) y se hornean a /public/textures
 * para que el recorrido 3D solo tenga que decodificar imágenes.
 */

export const TEXTURE_KEYS = [
  'groundMap',
  'groundNormal',
  'strataMap',
  'strataNormal',
  'gravelMap',
  'galvanizedMap',
  'galvanizedRough',
  'brushedMap',
  'brushedRough',
  'concreteMap',
  'concreteNormal',
  'paintNormal',
  'waterNormal',
  'grassBlades',
  'solarCells',
  'screenSlots',
] as const;

export type TextureKey = (typeof TEXTURE_KEYS)[number];
export type TextureSet = Record<TextureKey, THREE.Texture>;

const COLOR_KEYS = new Set<TextureKey>([
  'groundMap',
  'strataMap',
  'gravelMap',
  'galvanizedMap',
  'brushedMap',
  'concreteMap',
  'grassBlades',
  'solarCells',
  'screenSlots',
]);

export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type RGB = [number, number, number];

function hex(h: string): RGB {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** fbm de value noise sobre retícula periódica: el resultado es tileable en ambos ejes. */
export function fbmField(
  w: number,
  h: number,
  seed: number,
  cellsX: number,
  octaves = 5,
  gain = 0.5,
  aspectY = h / w,
): Float32Array {
  const out = new Float32Array(w * h);
  let amp = 1;
  let norm = 0;
  let cells = cellsX;
  for (let o = 0; o < octaves; o++) {
    const cx = Math.max(1, Math.round(cells));
    const cy = Math.max(1, Math.round(cells * aspectY));
    const rand = seeded(seed * 977 + o * 131);
    const lattice = new Float32Array(cx * cy);
    for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
    for (let y = 0; y < h; y++) {
      const fy = (y / h) * cy;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const r0 = (y0 % cy) * cx;
      const r1 = ((y0 + 1) % cy) * cx;
      for (let x = 0; x < w; x++) {
        const fx = (x / w) * cx;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const x1 = (x0 + 1) % cx;
        const a = lattice[r0 + x0]!;
        const b = lattice[r0 + x1]!;
        const c = lattice[r1 + x0]!;
        const d = lattice[r1 + x1]!;
        out[y * w + x]! += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
      }
    }
    norm += amp;
    amp *= gain;
    cells *= 2;
  }
  for (let i = 0; i < out.length; i++) out[i]! /= norm;
  return out;
}

function makeCanvas(w: number, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  return { c, ctx };
}

/** Normal map tangente (convención OpenGL, +Y hacia arriba de la textura). */
function heightToNormal(height: Float32Array, w: number, h: number, strength: number) {
  const { c, ctx } = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const up = ((y - 1 + h) % h) * w;
    const dn = ((y + 1) % h) * w;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const l = height[row + ((x - 1 + w) % w)]!;
      const r = height[row + ((x + 1) % w)]!;
      const u = height[up + x]!;
      const d = height[dn + x]!;
      let nx = (l - r) * strength;
      let ny = (d - u) * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (row + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function readHeight(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const d = ctx.getImageData(0, 0, w, h).data;
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4]! / 255;
  return out;
}

/** Dibuja con envoltura para que los trazos cerca del borde no corten el tileado. */
function wrapDraw(w: number, h: number, x: number, y: number, r: number, draw: (ox: number, oy: number) => void) {
  for (const ox of [0, -w, w]) {
    if (ox !== 0 && (x + ox < -r || x + ox > w + r)) continue;
    for (const oy of [0, -h, h]) {
      if (oy !== 0 && (y + oy < -r || y + oy > h + r)) continue;
      draw(ox, oy);
    }
  }
}

function drawPebble(
  ctx: CanvasRenderingContext2D,
  hctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  base: RGB,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = 'rgba(20,14,10,0.45)';
  ctx.beginPath();
  ctx.ellipse(rx * 0.12, ry * 0.2, rx * 1.06, ry * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(-rx * 0.35, -ry * 0.4, rx * 0.1, 0, 0, Math.max(rx, ry) * 1.05);
  const lit = mix(base, [255, 246, 230], 0.32);
  const dark = mix(base, [18, 14, 12], 0.42);
  g.addColorStop(0, `rgb(${lit[0] | 0},${lit[1] | 0},${lit[2] | 0})`);
  g.addColorStop(0.55, `rgb(${base[0] | 0},${base[1] | 0},${base[2] | 0})`);
  g.addColorStop(1, `rgb(${dark[0] | 0},${dark[1] | 0},${dark[2] | 0})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  hctx.save();
  hctx.translate(x, y);
  hctx.rotate(rot);
  const hg = hctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry));
  hg.addColorStop(0, 'rgba(255,255,255,0.95)');
  hg.addColorStop(0.7, 'rgba(255,255,255,0.55)');
  hg.addColorStop(1, 'rgba(255,255,255,0)');
  hctx.fillStyle = hg;
  hctx.beginPath();
  hctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  hctx.fill();
  hctx.restore();
}

/* —————————————————— Suelo: pasto seco de verano con hebras —————————————————— */

function groundTextures(S: number) {
  const macro = fbmField(S, S, 11, 3, 4, 0.55);
  const mid = fbmField(S, S, 12, 9, 4, 0.5);
  const fine = fbmField(S, S, 13, 48, 3, 0.55);
  const { c, ctx } = makeCanvas(S);
  const { ctx: hctx } = makeCanvas(S);
  const img = ctx.createImageData(S, S);
  const himg = hctx.createImageData(S, S);
  const dry = hex('#b29b63');
  const green = hex('#7b7a49');
  const soil = hex('#806a4c');
  for (let i = 0; i < S * S; i++) {
    const g = sstep(0.36, 0.66, macro[i]!);
    const patch = sstep(0.4, 0.24, mid[i]!) * 0.85;
    let col = mix(dry, green, g);
    col = mix(col, soil, patch);
    const shade = 0.8 + fine[i]! * 0.4;
    img.data[i * 4] = col[0] * shade;
    img.data[i * 4 + 1] = col[1] * shade;
    img.data[i * 4 + 2] = col[2] * shade;
    img.data[i * 4 + 3] = 255;
    const hv = (fine[i]! * 0.55 + mid[i]! * 0.25 + (1 - patch) * 0.2) * 255;
    himg.data[i * 4] = himg.data[i * 4 + 1] = himg.data[i * 4 + 2] = hv;
    himg.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);

  const rand = seeded(21);
  const palette = ['#cdbd84', '#958748', '#8a8a4e', '#5d6234', '#bca96d', '#6f6a3a'];
  const k = S / 1024;
  const count = Math.floor((S * S) / 22);
  ctx.lineCap = 'round';
  hctx.lineCap = 'round';
  for (let n = 0; n < count; n++) {
    const x = rand() * S;
    const y = rand() * S;
    const len = (3 + rand() * 9) * k;
    const ang = -Math.PI / 2 + (rand() - 0.5) * 1.1;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    ctx.strokeStyle = palette[(rand() * palette.length) | 0]!;
    ctx.globalAlpha = 0.35 + rand() * 0.5;
    ctx.lineWidth = Math.max(1, (0.8 + rand() * 0.8) * k);
    hctx.strokeStyle = '#ffffff';
    hctx.globalAlpha = 0.25 + rand() * 0.35;
    hctx.lineWidth = ctx.lineWidth;
    wrapDraw(S, S, x, y, len, (ox, oy) => {
      ctx.beginPath();
      ctx.moveTo(x + ox, y + oy);
      ctx.lineTo(x + ox + dx, y + oy + dy);
      ctx.stroke();
      hctx.beginPath();
      hctx.moveTo(x + ox, y + oy);
      hctx.lineTo(x + ox + dx, y + oy + dy);
      hctx.stroke();
    });
  }
  ctx.globalAlpha = 1;
  hctx.globalAlpha = 1;
  return { map: c, normal: heightToNormal(readHeight(hctx, S, S), S, S, 3.2) };
}

/* —————————————————— Estratos del corte —————————————————— */

type Layer = { t: number; kind: 'topsoil' | 'clay' | 'sand' | 'gravel' | 'silt' | 'rock'; color: string };

export const STRATA: Layer[] = [
  { t: 0.3, kind: 'topsoil', color: '#4b3a2a' },
  { t: 0.8, kind: 'clay', color: '#6e5a4a' },
  { t: 0.7, kind: 'sand', color: '#a48d6b' },
  { t: 1.6, kind: 'gravel', color: '#857664' },
  { t: 0.9, kind: 'silt', color: '#6d675f' },
  { t: 1.7, kind: 'gravel', color: '#77695a' },
  { t: 1.4, kind: 'rock', color: '#46423f' },
];

/** Profundidad total representada por la textura de estratos (unidades de escena). */
export const STRATA_DEPTH = STRATA.reduce((s, l) => s + l.t, 0);

function strataTextures(W: number, H: number) {
  const { c, ctx } = makeCanvas(W, H);
  const { ctx: hctx } = makeCanvas(W, H);
  const pxPerUnit = H / STRATA_DEPTH;
  const rand = seeded(77);
  const waves = [1, 2, 3, 5, 8].map((n) => ({ n, phase: rand() * Math.PI * 2, amp: (0.05 / n) * (0.6 + rand()) }));
  const boundary = (k: number, x: number) => {
    let off = 0;
    for (const wv of waves) off += Math.sin((x / W) * Math.PI * 2 * wv.n + wv.phase + k * 1.7) * wv.amp;
    return off * pxPerUnit;
  };

  let top = 0;
  const bounds: { y0: number; y1: number; layer: Layer; k: number }[] = [];
  STRATA.forEach((layer, k) => {
    const y0 = top;
    const y1 = top + layer.t * pxPerUnit;
    bounds.push({ y0, y1, layer, k });
    top = y1;
  });

  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, W, H);

  for (const b of bounds) {
    ctx.fillStyle = b.layer.color;
    ctx.beginPath();
    const steps = 96;
    for (let s = 0; s <= steps; s++) {
      const x = (s / steps) * W;
      const y = b.k === 0 ? 0 : b.y0 + boundary(b.k, x);
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let s = steps; s >= 0; s--) {
      const x = (s / steps) * W;
      const y = b.k === bounds.length - 1 ? H : b.y1 + boundary(b.k + 1, x);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  const grain = fbmField(W, H, 31, 12, 5, 0.55);
  const streak = fbmField(W, H, 32, 6, 4, 0.5, 6);
  const img = ctx.getImageData(0, 0, W, H);
  const himg = hctx.getImageData(0, 0, W, H);
  for (let i = 0; i < W * H; i++) {
    const g = 0.78 + grain[i]! * 0.34 + (streak[i]! - 0.5) * 0.18;
    img.data[i * 4] = Math.min(255, img.data[i * 4]! * g);
    img.data[i * 4 + 1] = Math.min(255, img.data[i * 4 + 1]! * g);
    img.data[i * 4 + 2] = Math.min(255, img.data[i * 4 + 2]! * g);
    const hv = 70 + grain[i]! * 90 + streak[i]! * 40;
    himg.data[i * 4] = himg.data[i * 4 + 1] = himg.data[i * 4 + 2] = hv;
  }
  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);

  const k = W / 2048;
  for (const b of bounds) {
    const yAt = (x: number, t: number) => {
      const a = b.y0 + (b.k === 0 ? 0 : boundary(b.k, x));
      const z = b.k === bounds.length - 1 ? H : b.y1 + boundary(b.k + 1, x);
      return a + (z - a) * t;
    };
    const bandH = b.y1 - b.y0;
    if (b.layer.kind === 'topsoil') {
      ctx.lineCap = 'round';
      for (let n = 0; n < 220 * k; n++) {
        const x = rand() * W;
        const y = yAt(x, rand() * 0.9);
        ctx.strokeStyle = rand() > 0.6 ? 'rgba(140,112,78,0.5)' : 'rgba(30,22,15,0.55)';
        ctx.lineWidth = (0.8 + rand() * 1.6) * k;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(
          x + (rand() - 0.5) * 30 * k,
          y + rand() * 20 * k,
          x + (rand() - 0.5) * 40 * k,
          y + rand() * 40 * k,
          x + (rand() - 0.5) * 50 * k,
          y + (10 + rand() * 50) * k,
        );
        ctx.stroke();
      }
    }
    if (b.layer.kind === 'clay' || b.layer.kind === 'silt') {
      const spacing = (b.layer.kind === 'clay' ? 9 : 6) * k;
      for (let yy = 0; yy < bandH; yy += spacing * (0.6 + rand() * 0.9)) {
        const t = yy / bandH;
        ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,230,200,0.10)' : 'rgba(30,18,10,0.16)';
        ctx.lineWidth = (1 + rand() * 2) * k;
        ctx.beginPath();
        for (let s = 0; s <= 64; s++) {
          const x = (s / 64) * W;
          const y = yAt(x, t) + Math.sin(x * 0.01 + yy) * 2 * k;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      if (b.layer.kind === 'clay') {
        for (let n = 0; n < 60 * k; n++) {
          const x = rand() * W;
          const y = yAt(x, 0.1 + rand() * 0.8);
          const r = (14 + rand() * 34) * k;
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
          g.addColorStop(0, 'rgba(150,98,62,0.16)');
          g.addColorStop(1, 'rgba(150,98,62,0)');
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(1, 0.32);
          ctx.fillStyle = g;
          ctx.fillRect(-r, -r, r * 2, r * 2);
          ctx.restore();
        }
      }
    }
    if (b.layer.kind === 'sand') {
      for (let n = 0; n < W * bandH * 0.02; n++) {
        const x = rand() * W;
        const y = yAt(x, rand());
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,240,210,0.35)' : 'rgba(60,40,20,0.3)';
        ctx.fillRect(x, y, k * (1 + rand()), k * (1 + rand()));
      }
      for (let n = 0; n < 18 * k; n++) {
        const x = rand() * W;
        const y = yAt(x, 0.15 + rand() * 0.7);
        ctx.strokeStyle = 'rgba(90,64,36,0.18)';
        ctx.lineWidth = 1.2 * k;
        for (let m = 0; m < 5; m++) {
          ctx.beginPath();
          ctx.moveTo(x + m * 6 * k, y);
          ctx.lineTo(x + m * 6 * k + 40 * k, y + 18 * k);
          ctx.stroke();
        }
      }
    }
    if (b.layer.kind === 'gravel') {
      const pal = ['#a39784', '#7c6f5f', '#bfb49f', '#8a8073', '#6c6258', '#9a8a70'].map(hex);
      const n = Math.floor((W * bandH) / (260 / (k * k)) / (k * k));
      for (let p = 0; p < n; p++) {
        const x = rand() * W;
        const y = yAt(x, 0.04 + rand() * 0.92);
        const r = (3 + Math.pow(rand(), 2.2) * 15) * k;
        drawPebble(ctx, hctx, x, y, r, r * (0.6 + rand() * 0.35), rand() * Math.PI, pal[(rand() * pal.length) | 0]!);
      }
    }
    if (b.layer.kind === 'rock') {
      ctx.lineJoin = 'round';
      for (let n = 0; n < 40 * k; n++) {
        let x = rand() * W;
        let y = yAt(x, rand() * 0.9);
        ctx.strokeStyle = 'rgba(12,10,9,0.55)';
        ctx.lineWidth = (0.8 + rand() * 1.5) * k;
        ctx.beginPath();
        ctx.moveTo(x, y);
        hctx.strokeStyle = 'rgba(0,0,0,0.6)';
        hctx.lineWidth = ctx.lineWidth * 1.6;
        hctx.beginPath();
        hctx.moveTo(x, y);
        for (let s = 0; s < 8; s++) {
          x += (rand() - 0.5) * 40 * k;
          y += rand() * 22 * k;
          ctx.lineTo(x, y);
          hctx.lineTo(x, y);
        }
        ctx.stroke();
        hctx.stroke();
      }
      for (let n = 0; n < 14 * k; n++) {
        const x = rand() * W;
        const y = yAt(x, rand());
        ctx.strokeStyle = 'rgba(190,180,165,0.16)';
        ctx.lineWidth = (2 + rand() * 3) * k;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.3) * 160 * k, y + (rand() - 0.5) * 40 * k);
        ctx.stroke();
      }
    }
  }

  for (const b of bounds.slice(1)) {
    ctx.strokeStyle = 'rgba(16,10,6,0.35)';
    ctx.lineWidth = 2.2 * k;
    ctx.beginPath();
    for (let s = 0; s <= 96; s++) {
      const x = (s / 96) * W;
      const y = b.y0 + boundary(b.k, x);
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  return { map: c, normal: heightToNormal(readHeight(hctx, W, H), W, H, 4.5) };
}

function gravelTexture(W: number, H: number) {
  const { c, ctx } = makeCanvas(W, H);
  const { ctx: hctx } = makeCanvas(W, H);
  ctx.fillStyle = '#4f463a';
  ctx.fillRect(0, 0, W, H);
  const rand = seeded(91);
  const pal = ['#a99c82', '#8e8069', '#7a6d5a', '#b8aa8d', '#6e6252', '#9a8f7c'].map(hex);
  const k = W / 512;
  const n = Math.floor((W * H) / (55 * k * k));
  for (let p = 0; p < n; p++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = (3 + rand() * 7) * k;
    wrapDraw(W, H, x, y, r * 1.2, (ox, oy) =>
      drawPebble(ctx, hctx, x + ox, y + oy, r, r * (0.65 + rand() * 0.3), rand() * Math.PI, pal[(rand() * pal.length) | 0]!),
    );
  }
  return c;
}

/* —————————————————— Metales —————————————————— */

function galvanizedTextures(S: number) {
  const cell = Math.max(8, Math.round(S / 22));
  const n = Math.ceil(S / cell);
  const rand = seeded(5);
  const pts: { x: number; y: number; tone: number; rough: number }[] = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      pts.push({
        x: (i + rand()) * cell,
        y: (j + rand()) * cell,
        tone: 0.9 + rand() * 0.16,
        rough: 0.26 + rand() * 0.22,
      });
    }
  }
  const streaks = fbmField(S, S, 6, 4, 4, 0.5, 8);
  const blotch = fbmField(S, S, 7, 5, 4, 0.55);
  const { c, ctx } = makeCanvas(S);
  const { c: rc, ctx: rctx } = makeCanvas(S);
  const img = ctx.createImageData(S, S);
  const rimg = rctx.createImageData(S, S);
  const base = hex('#bcc3ca');
  for (let y = 0; y < S; y++) {
    const cj = Math.floor(y / cell);
    for (let x = 0; x < S; x++) {
      const ci = Math.floor(x / cell);
      let best = 1e9;
      let pick = pts[0]!;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const jj = (cj + dj + n) % n;
          const ii = (ci + di + n) % n;
          const p = pts[jj * n + ii]!;
          let dx = p.x - x;
          let dy = p.y - y;
          if (dx > S / 2) dx -= S;
          if (dx < -S / 2) dx += S;
          if (dy > S / 2) dy -= S;
          if (dy < -S / 2) dy += S;
          const d = dx * dx + dy * dy;
          if (d < best) {
            best = d;
            pick = p;
          }
        }
      }
      const i = (y * S + x) * 4;
      const weather = 0.92 + streaks[y * S + x]! * 0.12 - sstep(0.62, 0.8, blotch[y * S + x]!) * 0.12;
      const t = pick.tone * weather;
      img.data[i] = base[0] * t;
      img.data[i + 1] = base[1] * t;
      img.data[i + 2] = base[2] * t * 1.02;
      img.data[i + 3] = 255;
      const r = (pick.rough + sstep(0.62, 0.8, blotch[y * S + x]!) * 0.25) * 255;
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = r;
      rimg.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  return { map: c, rough: rc };
}

function brushedTextures(S: number) {
  const lines = fbmField(S, S, 41, 2, 5, 0.6, 96);
  const fine = fbmField(S, S, 42, 128, 2, 0.5, 0.05);
  const { c, ctx } = makeCanvas(S);
  const { c: rc, ctx: rctx } = makeCanvas(S);
  const img = ctx.createImageData(S, S);
  const rimg = rctx.createImageData(S, S);
  const base = hex('#cdd2d8');
  for (let i = 0; i < S * S; i++) {
    const t = 0.86 + lines[i]! * 0.2 + (fine[i]! - 0.5) * 0.06;
    img.data[i * 4] = base[0] * t;
    img.data[i * 4 + 1] = base[1] * t;
    img.data[i * 4 + 2] = base[2] * t;
    img.data[i * 4 + 3] = 255;
    const r = (0.2 + (1 - lines[i]!) * 0.22) * 255;
    rimg.data[i * 4] = rimg.data[i * 4 + 1] = rimg.data[i * 4 + 2] = r;
    rimg.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  return { map: c, rough: rc };
}

function concreteTextures(S: number) {
  const n1 = fbmField(S, S, 51, 6, 5, 0.55);
  const n2 = fbmField(S, S, 52, 32, 3, 0.5);
  const { c, ctx } = makeCanvas(S);
  const { ctx: hctx } = makeCanvas(S);
  const img = ctx.createImageData(S, S);
  const himg = hctx.createImageData(S, S);
  const base = hex('#a7a59e');
  for (let i = 0; i < S * S; i++) {
    const stain = sstep(0.6, 0.78, n1[i]!) * 0.14;
    const t = 0.86 + n2[i]! * 0.22 - stain;
    img.data[i * 4] = base[0] * t;
    img.data[i * 4 + 1] = base[1] * t;
    img.data[i * 4 + 2] = base[2] * t * 0.98;
    img.data[i * 4 + 3] = 255;
    const hv = (0.5 + (n2[i]! - 0.5) * 0.6) * 255;
    himg.data[i * 4] = himg.data[i * 4 + 1] = himg.data[i * 4 + 2] = hv;
    himg.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);
  const rand = seeded(53);
  const k = S / 1024;
  for (let p = 0; p < S * S * 0.004; p++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = (0.6 + rand() * 2.2) * k;
    const light = rand() > 0.55;
    ctx.fillStyle = light ? 'rgba(220,216,206,0.55)' : 'rgba(60,58,54,0.5)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    hctx.fillStyle = light ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.6)';
    hctx.beginPath();
    hctx.arc(x, y, r, 0, Math.PI * 2);
    hctx.fill();
  }
  return { map: c, normal: heightToNormal(readHeight(hctx, S, S), S, S, 2.2) };
}

function paintNormal(S: number) {
  const n = fbmField(S, S, 61, 64, 3, 0.5);
  return heightToNormal(n, S, S, 1.4);
}

/* —————————————————— Agua, nubes, pasto, celdas —————————————————— */

function waterNormal(S: number) {
  const a = fbmField(S, S, 71, 6, 5, 0.52);
  const b = fbmField(S, S, 72, 14, 4, 0.5, 0.6);
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const swell = Math.sin(((x + y * 0.35) / S) * Math.PI * 2 * 4 + a[i]! * 5.5) * 0.18;
      h[i] = a[i]! * 0.65 + b[i]! * 0.35 + swell;
    }
  }
  return heightToNormal(h, S, S, 6);
}

function grassBlades(W: number, H: number) {
  const { c, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  const rand = seeded(101);
  const pal = ['#9c9058', '#b9a96e', '#71783e', '#5a632f', '#8a7f4a', '#a8996a', '#c6b884'];
  const k = W / 512;
  for (let n = 0; n < 300; n++) {
    const spread = Math.pow(rand(), 0.8);
    const x = W * 0.5 + (rand() < 0.5 ? -1 : 1) * spread * W * 0.42;
    const h = H * (0.25 + rand() * 0.72) * (1 - spread * 0.45);
    const lean = (x - W * 0.5) * (0.25 + rand() * 0.5) + (rand() - 0.5) * W * 0.08;
    const w = (1 + rand() * 1.8) * k;
    const base = pal[(rand() * pal.length) | 0]!;
    const g = ctx.createLinearGradient(0, H, 0, H - h);
    g.addColorStop(0, '#2c2a18');
    g.addColorStop(0.35, base);
    g.addColorStop(1, base);
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.8 + rand() * 0.2;
    ctx.beginPath();
    ctx.moveTo(x - w, H);
    ctx.quadraticCurveTo(x + lean * 0.35, H - h * 0.6, x + lean, H - h);
    ctx.quadraticCurveTo(x + lean * 0.35 + w * 0.3, H - h * 0.55, x + w, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return c;
}

function solarCells(W: number, H: number) {
  const { c, ctx } = makeCanvas(W, H);
  const cols = 6;
  const rows = 10;
  ctx.fillStyle = '#d9dee6';
  ctx.fillRect(0, 0, W, H);
  const pad = W * 0.02;
  const gw = (W - pad * 2) / cols;
  const gh = (H - pad * 2) / rows;
  const n = fbmField(W, H, 111, 40, 3, 0.5);
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = pad + col * gw + gw * 0.03;
      const y = pad + r * gh + gh * 0.04;
      const g = ctx.createLinearGradient(x, y, x + gw, y + gh);
      g.addColorStop(0, '#132a52');
      g.addColorStop(1, '#0a1a38');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, gw * 0.94, gh * 0.92);
    }
  }
  const img = ctx.getImageData(0, 0, W, H);
  for (let i = 0; i < W * H; i++) {
    if (img.data[i * 4 + 2]! < 120) {
      const t = 0.88 + n[i]! * 0.26;
      img.data[i * 4] = img.data[i * 4]! * t;
      img.data[i * 4 + 1] = img.data[i * 4 + 1]! * t;
      img.data[i * 4 + 2] = img.data[i * 4 + 2]! * t;
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = 'rgba(205,212,224,0.75)';
  ctx.lineWidth = Math.max(1, W / 700);
  for (let col = 0; col < cols; col++) {
    for (const f of [0.3, 0.7]) {
      const x = pad + col * gw + gw * f;
      ctx.beginPath();
      ctx.moveTo(x, pad);
      ctx.lineTo(x, H - pad);
      ctx.stroke();
    }
  }
  return c;
}

function screenSlots(S: number) {
  const { c, ctx } = makeCanvas(S);
  ctx.fillStyle = '#9aa2aa';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#1b2026';
  const rows = 24;
  const h = S / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (S / 12);
    for (let s = 0; s < 6; s++) {
      ctx.fillRect(off + s * (S / 6) + S * 0.02, r * h + h * 0.38, S / 6 - S * 0.05, h * 0.24);
    }
  }
  return c;
}

/** Genera todas las texturas como canvases. `scale` 1 = resolución de stills. */
export function generateTextureCanvases(scale = 1): Record<TextureKey, HTMLCanvasElement> {
  const s = (n: number) => Math.max(64, Math.round(n * scale));
  const ground = groundTextures(s(2048));
  const strata = strataTextures(s(2048), s(2400));
  const galv = galvanizedTextures(s(1024));
  const brushed = brushedTextures(s(1024));
  const concrete = concreteTextures(s(1024));
  return {
    groundMap: ground.map,
    groundNormal: ground.normal,
    strataMap: strata.map,
    strataNormal: strata.normal,
    gravelMap: gravelTexture(s(512), s(1024)),
    galvanizedMap: galv.map,
    galvanizedRough: galv.rough,
    brushedMap: brushed.map,
    brushedRough: brushed.rough,
    concreteMap: concrete.map,
    concreteNormal: concrete.normal,
    paintNormal: paintNormal(s(512)),
    waterNormal: waterNormal(s(1024)),
    grassBlades: grassBlades(s(512), s(256)),
    solarCells: solarCells(s(1024), s(1536)),
    screenSlots: screenSlots(s(512)),
  };
}

function configure(tex: THREE.Texture, key: TextureKey, anisotropy: number) {
  tex.colorSpace = COLOR_KEYS.has(key) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (key !== 'grassBlades') {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function texturesFromCanvases(
  canvases: Record<TextureKey, HTMLCanvasElement>,
  anisotropy = 8,
): TextureSet {
  const out = {} as TextureSet;
  for (const key of TEXTURE_KEYS) out[key] = configure(new THREE.CanvasTexture(canvases[key]), key, anisotropy);
  return out;
}

/** Carga el set horneado (/textures/<key>.webp); decodifica fuera del hilo principal cuando el navegador lo permite. */
export async function loadTextureSet(baseUrl: string, anisotropy = 8): Promise<TextureSet> {
  const bitmapLoader = typeof createImageBitmap === 'function' ? new THREE.ImageBitmapLoader() : null;
  bitmapLoader?.setOptions({ imageOrientation: 'flipY' });
  const imageLoader = new THREE.TextureLoader();
  const load = async (key: TextureKey) => {
    const url = `${baseUrl}/${key}.webp`;
    if (bitmapLoader) {
      try {
        const bitmap = await bitmapLoader.loadAsync(url);
        const tex = new THREE.Texture(bitmap as unknown as HTMLImageElement);
        tex.flipY = false;
        return tex;
      } catch {
        /* Safari antiguo: sin opciones en createImageBitmap */
      }
    }
    return imageLoader.loadAsync(url);
  };
  const entries = await Promise.all(
    TEXTURE_KEYS.map(async (key) => [key, configure(await load(key), key, anisotropy)] as const),
  );
  return Object.fromEntries(entries) as TextureSet;
}
