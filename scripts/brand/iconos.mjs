/**
 * Genera, a partir de los logos oficiales de smarthydro.cl en public/brand/:
 * - el logotipo de cabecera sin el sello Empresa B en src/assets/brand/ (el sello se muestra aparte, una sola vez),
 * - favicon.ico (16/32/48), íconos PNG, apple-touch-icon e ícono maskable para el manifest.
 * Uso: node scripts/brand/iconos.mjs
 */
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const BRAND = 'public/brand';
const ASSETS = 'src/assets/brand';
const OUT = 'public';
// Columnas vacías 1229–1384 separan el logotipo del sello B en el original de 1634×627.
const WORDMARK = { left: 0, top: 0, width: 1229, height: 627 };
// La marca (isotipo) ocupa x 0–350.
const MARK = { left: 0, top: 0, width: 351, height: 627 };

async function wordmark(src, out) {
  await sharp(src).extract(WORDMARK).resize({ height: 120 }).png({ compressionLevel: 9, palette: false }).toFile(out);
}

async function mark(height) {
  return sharp(`${BRAND}/smarthydro-logo.png`).extract(MARK).resize({ height }).png().toBuffer();
}

async function squareIcon(size, markRatio, background) {
  const m = await mark(Math.round(size * markRatio));
  const meta = await sharp(m).metadata();
  return sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: m, left: Math.round((size - meta.width) / 2), top: Math.round((size - meta.height) / 2) }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, e);
    header.writeUInt8(size >= 256 ? 0 : size, e + 1);
    header.writeUInt8(0, e + 2);
    header.writeUInt8(0, e + 3);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.data)]);
}

const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
const white = { r: 255, g: 255, b: 255, alpha: 1 };

await wordmark(`${BRAND}/smarthydro-logo.png`, `${ASSETS}/smarthydro-wordmark.png`);
await wordmark(`${BRAND}/logo-blanco.png`, `${ASSETS}/smarthydro-wordmark-blanco.png`);

const icoSizes = [16, 32, 48];
const icoImages = await Promise.all(icoSizes.map(async (size) => ({ size, data: await squareIcon(size, 0.94, transparent) })));
await writeFile(`${OUT}/favicon.ico`, ico(icoImages));
await writeFile(`${OUT}/favicon-32.png`, icoImages[1].data);
await writeFile(`${OUT}/icon-192.png`, await squareIcon(192, 0.8, transparent));
await writeFile(`${OUT}/icon-512.png`, await squareIcon(512, 0.8, transparent));
await writeFile(`${OUT}/icon-maskable-512.png`, await squareIcon(512, 0.58, white));
await writeFile(`${OUT}/apple-touch-icon.png`, await squareIcon(180, 0.7, white));
console.log('Íconos y logotipos generados.');
