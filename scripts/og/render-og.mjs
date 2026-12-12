#!/usr/bin/env node
/**
 * Compone public/og-image.jpg (1200×630) con el render del hero, el logotipo oficial y el titular en Lato local.
 * Uso: node scripts/og/render-og.mjs
 */
import { chromium } from 'playwright';
import sharp from 'sharp';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const url = (p) => pathToFileURL(path.join(repo, p)).href;

const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<style>
  @font-face { font-family: Lato; font-weight: 900; src: url('${url('src/assets/fonts/lato-latin-900-normal.woff2')}') format('woff2'); }
  @font-face { font-family: Roboto; font-weight: 400; src: url('${url('src/assets/fonts/roboto-latin-400-normal.woff2')}') format('woff2'); }
  @font-face { font-family: Roboto; font-weight: 500; src: url('${url('src/assets/fonts/roboto-latin-500-normal.woff2')}') format('woff2'); }
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; overflow: hidden; background: #0f1b33; }
  .og { position: relative; width: 1200px; height: 630px; }
  .og img.bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 88% 46%; }
  .og::after {
    content: ''; position: absolute; inset: 0;
    background:
      linear-gradient(90deg, rgba(15,27,51,0.9) 0%, rgba(15,27,51,0.74) 30%, rgba(15,27,51,0.2) 56%, rgba(15,27,51,0) 70%),
      linear-gradient(0deg, rgba(15,27,51,0.6) 0%, rgba(15,27,51,0) 30%);
  }
  .copy { position: absolute; z-index: 1; left: 72px; top: 64px; bottom: 64px; display: flex; flex-direction: column; }
  .logo { height: 64px; width: auto; align-self: flex-start; }
  h1 { margin-top: auto; font: 900 74px/0.98 Lato, sans-serif; letter-spacing: -0.02em; color: #fff; }
  h1 span { color: #cccf07; }
  p { margin-top: 22px; font: 400 25px/1.4 Roboto, sans-serif; color: #d5deee; max-width: 30ch; }
  .tag { margin-top: 30px; display: flex; align-items: center; gap: 14px; font: 500 17px/1 Roboto, sans-serif; letter-spacing: 0.14em; text-transform: uppercase; color: #fff; }
  .tag::before { content: ''; width: 36px; height: 2px; background: #cccf07; }
</style>
</head>
<body>
  <div class="og">
    <img class="bg" src="${url('src/assets/renders/hero-wide.webp')}" alt="" />
    <div class="copy">
      <img class="logo" src="${url('src/assets/brand/smarthydro-wordmark-blanco.png')}" alt="" />
      <h1>Telemetría<br />de aguas<br /><span>subterráneas</span></h1>
      <p>Monitoreo en tiempo real y reportes a la DGA, desde el pozo hasta Ikolu.</p>
      <div class="tag">Chillán, Chile · Empresa B</div>
    </div>
  </div>
</body>
</html>`;

const tmp = path.join(here, 'og.html');
await fs.writeFile(tmp, html);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
const png = await page.screenshot({ type: 'png' });
await browser.close();
await fs.rm(tmp);

await sharp(png).jpeg({ quality: 84, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(path.join(repo, 'public/og-image.jpg'));
console.log('public/og-image.jpg listo');
