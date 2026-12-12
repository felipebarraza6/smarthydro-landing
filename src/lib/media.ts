import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import { join } from 'node:path';
import sharp from 'sharp';

export type Responsive = { srcset: string; src: string; width: number; height: number };

/** srcset en un formato a partir de un render de src/assets (solo en build/servidor). */
export async function responsive(
  image: ImageMetadata,
  widths: number[],
  format: 'avif' | 'webp',
  quality: number,
): Promise<Responsive> {
  const usable = widths.filter((w) => w <= image.width);
  const results = await Promise.all(usable.map((width) => getImage({ src: image, width, format, quality })));
  const largest = results.at(-1)!;
  return {
    srcset: results.map((r, i) => `${r.src} ${usable[i]}w`).join(', '),
    src: largest.src,
    width: image.width,
    height: image.height,
  };
}

/** Placeholder diminuto en línea (≈300 B) para fundir la imagen real encima. */
export async function lqip(relativePath: string, width = 32): Promise<string> {
  const buffer = await sharp(join(process.cwd(), relativePath)).resize({ width }).webp({ quality: 45 }).toBuffer();
  return `data:image/webp;base64,${buffer.toString('base64')}`;
}
