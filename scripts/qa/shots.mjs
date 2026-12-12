/**
 * Capturas de QA: hero en 5 anchos y cada sección, con registro de errores de consola.
 * Uso: node scripts/qa/shots.mjs [url] [salida] [navegador: chromium|firefox|webkit]
 */
import { mkdir } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';

const url = process.argv[2] ?? 'http://127.0.0.1:4321/';
const out = process.argv[3] ?? 'scripts/qa/out';
const engine = { chromium, firefox, webkit }[process.argv[4] ?? 'chromium'];
await mkdir(out, { recursive: true });

const HERO_SIZES = [
  { name: '390', width: 390, height: 844, mobile: true },
  { name: '1024', width: 1024, height: 768 },
  { name: '1280', width: 1280, height: 800 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
];
const SECTIONS = ['recorrido', 'soluciones', 'ikolu', 'como-funciona', 'cifras', 'cotiza'];

const browser = await engine.launch({
  args:
    engine === chromium
      ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
      : [],
});
const problems = [];

for (const size of HERO_SIZES) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: size.mobile ? 2 : 1,
    isMobile: engine !== firefox && !!size.mobile,
    hasTouch: !!size.mobile,
  });
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${size.name}] ${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`[${size.name}] pageerror: ${e.message}`));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('.hero__img')?.classList.contains('is-loaded'));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/hero-${size.name}.png` });

  if (size.name === '1440' || size.name === '390') {
    for (const id of SECTIONS) {
      await page.evaluate((sid) => document.getElementById(sid)?.scrollIntoView({ block: 'start' }), id);
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `${out}/section-${id}-${size.name}.png` });
    }
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${out}/section-footer-${size.name}.png` });
  }
  await context.close();
}

await browser.close();
console.log(problems.length ? problems.join('\n') : 'Sin errores ni advertencias de consola.');
