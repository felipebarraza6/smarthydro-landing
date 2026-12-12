/**
 * Estados funcionales: movimiento reducido, menú móvil (foco y Escape), página 404, enlace de salto
 * y diagrama isométrico en móvil.
 * Uso: node scripts/qa/states.mjs [url] [salida] [navegador: chromium|firefox|webkit]
 */
import { mkdir } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';

const url = (process.argv[2] ?? 'http://127.0.0.1:4321/').replace(/\/$/, '');
const out = process.argv[3] ?? 'scripts/qa/out';
const engineName = process.argv[4] ?? 'chromium';
const engine = { chromium, firefox, webkit }[engineName];
await mkdir(out, { recursive: true });

const results = [];
let lastErrors = [];
const check = (name, ok) =>
  results.push(
    `${ok ? 'OK ' : 'FALLA'} ${name}${ok || !lastErrors.length ? '' : ` → ${lastErrors.join(' | ').slice(0, 400)}`}`,
  );

async function open(viewport, options = {}) {
  const mobile = viewport.width < 600;
  // Navegador nuevo por escenario (visita nueva): WebKit comparte la caché en memoria entre contextos
  // y marcaría las fuentes precargadas como no usadas.
  const browser = await engine.launch();
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: engineName !== 'firefox' && mobile,
    hasTouch: mobile,
    ...options,
  });
  const closeContext = context.close.bind(context);
  context.close = async () => {
    await closeContext();
    await browser.close();
  };
  const page = await context.newPage();
  const errors = [];
  lastErrors = errors;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.text()));
  return { context, page, errors };
}

const scrollBelowHeader = (page, selector, offset = 16) =>
  page.evaluate(
    ([sel, off]) => {
      const el = document.querySelector(sel);
      const header = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0;
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - header - off);
    },
    [selector, offset],
  );

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  const { context, page, errors } = await open(viewport, {
    reducedMotion: 'reduce',
  });
  const sceneRequests = [];
  page.on('request', (r) => /JourneyScene|three/i.test(r.url()) && sceneRequests.push(r.url()));
  await page.goto(`${url}/`, { waitUntil: 'networkidle' });
  const mode = await page.getAttribute('#recorrido', 'data-mode');
  check(`movimiento reducido ${viewport.width}: recorrido estático (${mode})`, mode === 'static');
  await scrollBelowHeader(page, '#recorrido .journey__stages', 0);
  await page.waitForTimeout(400);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(400);
  check(`movimiento reducido ${viewport.width}: no descarga Three.js`, sceneRequests.length === 0);
  await scrollBelowHeader(page, '#recorrido .journey__stages', 0);
  await page.waitForTimeout(600);
  await page.screenshot({
    path: `${out}/reducido-recorrido-${viewport.width}.png`,
  });
  check(`movimiento reducido ${viewport.width}: sin errores de consola`, errors.length === 0);
  await context.close();
}

{
  const { context, page, errors } = await open({ width: 390, height: 844 });
  await page.goto(`${url}/`, { waitUntil: 'networkidle' });
  const button = page.locator('.site-header .menu-button');
  await button.click();
  await page.waitForTimeout(500);
  check(
    'menú móvil abre como diálogo modal',
    await page.evaluate(() => document.querySelector('#menu-movil')?.open === true),
  );
  check('aria-expanded verdadero', (await button.getAttribute('aria-expanded')) === 'true');
  check(
    'foco dentro del menú',
    await page.evaluate(() => document.querySelector('#menu-movil')?.contains(document.activeElement)),
  );
  await page.screenshot({ path: `${out}/menu-movil-390.png` });
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
  check(
    'Tab no escapa del menú',
    await page.evaluate(() => {
      const el = document.activeElement;
      return el === document.body || document.querySelector('#menu-movil')?.contains(el);
    }),
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  check('Escape cierra el menú', await page.evaluate(() => !document.querySelector('#menu-movil')?.open));
  check(
    'foco vuelve al botón',
    await page.evaluate(() => document.activeElement === document.querySelector('.site-header .menu-button')),
  );
  await button.click();
  await page.waitForTimeout(400);
  await page.locator('#menu-movil a[href="/#como-funciona"]').click();
  await page.waitForTimeout(1600);
  check('enlace del menú cierra y navega', await page.evaluate(() => !document.querySelector('#menu-movil')?.open));
  const top = await page.evaluate(() => document.querySelector('#como-funciona')?.getBoundingClientRect().top ?? 999);
  check(`sección destino justo bajo la cabecera (top ${Math.round(top)}px)`, Math.abs(top - 72) <= 2);
  await scrollBelowHeader(page, '.how__figure');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/como-funciona-figura-390.png` });
  check('menú móvil sin errores de consola', errors.length === 0);
  await context.close();
}

{
  const { context, page, errors } = await open({ width: 1440, height: 900 });
  await page.goto(`${url}/`, { waitUntil: 'networkidle' });
  await page.keyboard.press('Tab');
  await page.waitForTimeout(450);
  const skip = await page.evaluate(() => {
    const el = document.activeElement;
    const box = el?.getBoundingClientRect();
    return {
      cls: el?.className,
      visible: !!box && box.top >= 0 && box.width > 0,
    };
  });
  check('primer Tab enfoca el enlace de salto visible', String(skip.cls).includes('skip-link') && skip.visible);
  await page.screenshot({
    path: `${out}/enlace-salto-1440.png`,
    clip: { x: 0, y: 0, width: 1440, height: 200 },
  });
  check('enlace de salto sin errores', errors.length === 0);
  await context.close();
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  const { context, page, errors } = await open(viewport);
  const response = await page.goto(`${url}/no-existe`, {
    waitUntil: 'networkidle',
  });
  const own404 = (e) => e.includes('status of 404');
  check(`404 ${viewport.width}: estado HTTP ${response?.status()}`, response?.status() === 404);
  check(
    `404 ${viewport.width}: noindex`,
    (await page.getAttribute('meta[name="robots"]', 'content'))?.includes('noindex'),
  );
  check(`404 ${viewport.width}: enlace al inicio`, await page.locator('main a[href="/"]').isVisible());
  await page.screenshot({ path: `${out}/404-${viewport.width}.png` });
  check(
    `404 ${viewport.width}: sin errores de consola (salvo el 404 del documento)`,
    errors.filter((e) => !own404(e)).length === 0,
  );
  await context.close();
}

console.log(results.join('\n'));
if (results.some((r) => r.startsWith('FALLA'))) process.exit(1);
