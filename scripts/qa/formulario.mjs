/**
 * Prueba del formulario de cotización: validación, estado mailto (sin endpoint) y estados de éxito
 * y error con un endpoint simulado (la petición se intercepta; no sale de la máquina).
 * Uso: node scripts/qa/formulario.mjs [url] [salida] [navegador: chromium|firefox|webkit]
 */
import { mkdir } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';

const url = process.argv[2] ?? 'http://127.0.0.1:4321/';
const out = process.argv[3] ?? 'scripts/qa/out';
const engine = { chromium, firefox, webkit }[process.argv[4] ?? 'chromium'];
const FAKE_ENDPOINT = 'https://cotizaciones.example.test/api';
await mkdir(out, { recursive: true });

const results = [];
let lastErrors = [];
const check = (name, ok) =>
  results.push(
    `${ok ? 'OK ' : 'FALLA'} ${name}${ok || !lastErrors.length ? '' : ` → ${lastErrors.join(' | ').slice(0, 400)}`}`,
  );

async function open(endpointStatus) {
  // Navegador nuevo por escenario (visita nueva): WebKit comparte la caché en memoria entre contextos
  // y marcaría las fuentes precargadas como no usadas.
  const browser = await engine.launch(engine === chromium ? { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] } : {});
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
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
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('500') && errors.push(m.text()));
  if (endpointStatus) {
    await page.addInitScript((endpoint) => {
      new MutationObserver((_, obs) => {
        const form = document.querySelector('.quote__form');
        if (form) {
          form.setAttribute('data-endpoint', endpoint);
          obs.disconnect();
        }
      }).observe(document, { childList: true, subtree: true });
    }, FAKE_ENDPOINT);
    await page.route(`${FAKE_ENDPOINT}**`, async (route) => {
      const body = route.request().postDataJSON();
      page.__payload = body;
      await new Promise((r) => setTimeout(r, 400));
      await route.fulfill({
        status: endpointStatus,
        contentType: 'application/json',
        body: '{}',
      });
    });
  }
  await page.goto(`${url}?recorrido=static`, { waitUntil: 'networkidle' });
  await page.locator('#cotiza').scrollIntoViewIfNeeded();
  return { context, page, errors };
}

async function fill(page) {
  await page.fill('#q-nombre', 'María Pérez');
  await page.fill('#q-empresa', 'Agrícola Los Andes');
  await page.fill('#q-correo', 'maria@agricola.cl');
  await page.fill('#q-telefono', '+56 9 1234 5678');
  await page.selectOption('#q-region', { label: 'Ñuble' });
  await page.fill('#q-cantidad', '4');
  await page.check('input[name="tipoCaptacion"][value="pozo"]');
  await page.fill('#q-mensaje', 'Tres pozos y un canal.');
}

{
  const { context, page, errors } = await open(null);
  await page.click('.quote__submit');
  await page.waitForTimeout(300);
  const invalid = await page.locator('[aria-invalid="true"]').count();
  check('envío vacío marca campos inválidos', invalid >= 6);
  check('resumen de errores visible', await page.locator('.quote__summary').isVisible());
  check('foco en el primer campo inválido', (await page.evaluate(() => document.activeElement?.id)) === 'q-nombre');
  await page.screenshot({ path: `${out}/form-errores.png`, fullPage: false });
  await page.fill('#q-correo', 'correo-invalido');
  await page.locator('#q-correo').blur();
  check('mensaje de correo inválido', (await page.textContent('#q-correo-error'))?.includes('correo'));
  await fill(page);
  check('errores se limpian al corregir', (await page.locator('[aria-invalid="true"]').count()) === 0);
  await page.click('.quote__submit');
  await page.waitForTimeout(500);
  const mailto = await page.getAttribute('[data-state="mailto"] [data-mailto]', 'href');
  check('sin endpoint: estado mailto visible', await page.locator('[data-state="mailto"]').isVisible());
  check('mailto con asunto y cuerpo', !!mailto && mailto.includes('subject=') && mailto.includes('Agr%C3%ADcola'));
  await page.screenshot({ path: `${out}/form-mailto.png` });
  check('sin errores de consola (mailto)', errors.length === 0);
  await context.close();
}

{
  const { context, page, errors } = await open(200);
  await fill(page);
  await page.click('.quote__submit');
  check('estado ocupado durante el envío', (await page.getAttribute('.quote__form', 'aria-busy')) === 'true');
  await page.locator('[data-state="success"]').waitFor({ state: 'visible' });
  check('endpoint 200: estado de éxito', true);
  check('payload JSON completo', page.__payload?.cantidadPuntos === 4 && page.__payload?.tipoCaptacion === 'pozo');
  await page.screenshot({ path: `${out}/form-exito.png` });
  await page.click('[data-state="success"] [data-reset]');
  check('volver a enviar muestra el formulario vacío', (await page.inputValue('#q-nombre')) === '');
  check('sin errores de consola (éxito)', errors.length === 0);
  await context.close();
}

{
  const { context, page, errors } = await open(500);
  await fill(page);
  await page.click('.quote__submit');
  await page.locator('[data-state="error"]').waitFor({ state: 'visible' });
  check(
    'endpoint 500: estado de error con alternativa por correo',
    await page.locator('[data-state="error"] [data-mailto]').isVisible(),
  );
  await page.screenshot({ path: `${out}/form-error.png` });
  check('sin errores de página (error)', errors.filter((e) => !e.includes('Failed to load resource')).length === 0);
  await context.close();
}

console.log(results.join('\n'));
if (results.some((r) => r.startsWith('FALLA'))) process.exit(1);
