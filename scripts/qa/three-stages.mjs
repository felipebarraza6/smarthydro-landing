/**
 * Captura cada etapa del recorrido 3D en vivo (forzado con ?recorrido=3d), al centro de cada etapa.
 * Sin GPU usa SwiftShader: el render es lento, por eso espera a que cámara, textos y riel se asienten.
 * Uso: node scripts/qa/three-stages.mjs [url] [salida]
 */
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://127.0.0.1:4321/';
const out = process.argv[3] ?? 'scripts/qa/out/3d';
const STAGES = ['superficie', 'caudalimetro', 'columna', 'nivel-y-sensor', 'bomba', 'senal'];
await mkdir(out, { recursive: true });

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${url}?recorrido=3d`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.getElementById('recorrido')?.scrollIntoView());
await page.waitForFunction(() => document.querySelector('.journey')?.classList.contains('is-live'), null, {
  timeout: 180000,
});

for (const [i, name] of STAGES.entries()) {
  await page.evaluate(
    (progress) => {
      const track = document.querySelector('.journey__track');
      const top = track.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, top + progress * (track.offsetHeight - window.innerHeight));
    },
    (i + 0.5) / STAGES.length,
  );
  await page.waitForFunction(
    (index) =>
      document.querySelector(`.journey__rail button[data-go="${index}"]`)?.getAttribute('aria-current') === 'step',
    i,
    { timeout: 60000 },
  );
  await page.waitForTimeout(14000);
  await page.screenshot({ path: `${out}/${i + 1}-${name}.png`, timeout: 150000 });
  console.log(`etapa ${i + 1} ${name}`);
}

await browser.close();
console.log(errors.length ? errors.join('\n') : 'Sin errores ni advertencias de consola.');
if (errors.length) process.exit(1);
