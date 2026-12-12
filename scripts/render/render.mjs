#!/usr/bin/env node
/**
 * Renderiza los stills del sitio y hornea las texturas del recorrido.
 *
 *   node scripts/render/render.mjs                 # todos los shots y texturas
 *   node scripts/render/render.mjs hero-wide iso   # solo algunos
 *   node scripts/render/render.mjs textures
 *
 * Salidas: src/assets/renders/<shot>[-<capa>].webp (+ <shot>.json con anclas en %),
 * public/textures/<clave>.webp. Las copias supermuestreadas quedan en scripts/render/out/.
 */
import { createServer } from 'vite';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const assetsDir = path.join(repo, 'src/assets/renders');
const texDir = path.join(repo, 'public/textures');
const rawDir = path.join(here, 'out');

const LAYERS = {
  'hero-wide': ['full', 'back', 'front'],
  'hero-mid': ['full'],
  'hero-tall': ['full'],
  'journey-poster': ['full'],
  cutaway: ['full'],
  iso: ['full'],
};

const requested = process.argv.slice(2);
const jobs = [];
for (const name of requested.length ? requested : ['textures', ...Object.keys(LAYERS)]) {
  const [shot, layer] = name.split(':');
  if (shot === 'textures') jobs.push({ shot, layer: 'full' });
  else if (layer) jobs.push({ shot, layer });
  else for (const l of LAYERS[shot] ?? ['full']) jobs.push({ shot, layer: l });
}

await fs.mkdir(assetsDir, { recursive: true });
await fs.mkdir(texDir, { recursive: true });
await fs.mkdir(rawDir, { recursive: true });

const server = await createServer({
  root: here,
  publicDir: path.join(repo, 'public'),
  configFile: false,
  logLevel: 'error',
  server: { port: 4400, strictPort: false, fs: { allow: [repo] } },
});
await server.listen();
const base = server.resolvedUrls.local[0];

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'],
});

try {
  for (const job of jobs) {
    const label = `${job.shot}:${job.layer}`;
    const started = Date.now();
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') console.log(`  [${label}] ${m.type()}: ${m.text()}`);
    });
    let fail = () => {};
    const failed = new Promise((_, reject) => {
      fail = reject;
    });
    failed.catch(() => {});
    page.on('pageerror', (e) => fail(new Error(`${label}: ${e.message}`)));
    page.on('response', (r) => {
      if (r.status() >= 500) fail(new Error(`${label}: HTTP ${r.status()} ${r.url()}`));
    });
    const ss = process.env.RENDER_SS ? `&ss=${process.env.RENDER_SS}` : '';
    await page.goto(`${base}?shot=${job.shot}&layer=${job.layer}${ss}`);
    await Promise.race([
      page.waitForFunction(() => window.__done === true, null, { timeout: 15 * 60_000, polling: 500 }),
      failed,
    ]);
    const error = await page.evaluate(() => window.__error);
    if (error) throw new Error(`${label}: ${error}`);

    if (job.shot === 'textures') {
      const textures = await page.evaluate(() => window.__textures);
      for (const [key, url] of Object.entries(textures)) {
        await fs.writeFile(path.join(texDir, `${key}.webp`), Buffer.from(url.split(',')[1], 'base64'));
      }
      console.log(`✓ texturas (${Object.keys(textures).length}) en ${Math.round((Date.now() - started) / 1000)} s`);
      await page.close();
      continue;
    }

    const meta = await page.evaluate(() => window.__meta);
    const dataUrl = await page.evaluate(() => document.getElementById('c').toDataURL('image/png'));
    await page.close();
    const raw = Buffer.from(dataUrl.split(',')[1], 'base64');
    const suffix = job.layer === 'full' ? '' : `-${job.layer}`;
    await fs.writeFile(path.join(rawDir, `${job.shot}${suffix}.png`), raw);

    const resized = sharp(raw).resize(meta.outWidth, meta.outHeight, { kernel: 'lanczos3' });
    const webp =
      job.layer === 'front' || job.shot === 'iso'
        ? resized.webp({ quality: 92, alphaQuality: 100, effort: 6 })
        : resized.webp({ quality: 92, effort: 6, smartSubsample: true });
    await webp.toFile(path.join(assetsDir, `${job.shot}${suffix}.webp`));
    await sharp(raw)
      .resize(Math.round(meta.outWidth / 2), Math.round(meta.outHeight / 2))
      .flatten({ background: '#F0EFF4' })
      .jpeg({ quality: 82 })
      .toFile(path.join(rawDir, `${job.shot}${suffix}-review.jpg`));

    if (Object.keys(meta.anchors ?? {}).length) {
      await fs.writeFile(
        path.join(assetsDir, `${job.shot}.json`),
        `${JSON.stringify({ width: meta.outWidth, height: meta.outHeight, anchors: meta.anchors }, null, 2)}\n`,
      );
    }
    console.log(`✓ ${label} ${meta.outWidth}×${meta.outHeight} en ${Math.round((Date.now() - started) / 1000)} s`);
  }
} finally {
  await browser.close();
  await server.close();
}
