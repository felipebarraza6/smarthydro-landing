/**
 * Graba el recorrido completo: escritorio con rueda (cursor visible) y móvil con gestos táctiles.
 * Solo copia la toma si llegó al final sin errores de consola.
 * Uso: node scripts/qa/video.mjs [url] [destino] [escritorio|movil]
 */
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://127.0.0.1:4321/';
const dest = process.argv[3] ?? 'scripts/qa/out';
const only = process.argv[4];
const scratch = '/tmp/qa-video';
await rm(scratch, { recursive: true, force: true });
await mkdir(dest, { recursive: true });

const POINTER_OVERLAY = () => {
  const style = document.createElement('style');
  style.textContent = `
    #qa-pointer{position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;
      background:rgba(255,255,255,.9);border:2px solid #16264a;box-shadow:0 2px 10px rgba(0,0,0,.35);
      pointer-events:none;z-index:2147483647;transition:transform .12s ease,opacity .2s;opacity:0}
    #qa-pointer.is-down{transform:scale(.7)}
    #qa-pointer.is-touch{width:44px;height:44px;margin:-22px 0 0 -22px;background:rgba(255,255,255,.35);border-color:rgba(255,255,255,.9)}`;
  const dot = document.createElement('div');
  dot.id = 'qa-pointer';
  const mount = () => {
    document.documentElement.append(style, dot);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
  const place = (x, y) => {
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    dot.style.opacity = '1';
  };
  addEventListener('mousemove', (e) => place(e.clientX, e.clientY), {
    capture: true,
    passive: true,
  });
  addEventListener('mousedown', () => dot.classList.add('is-down'), true);
  addEventListener('mouseup', () => dot.classList.remove('is-down'), true);
  addEventListener(
    'touchstart',
    (e) => {
      dot.classList.add('is-touch');
      place(e.touches[0].clientX, e.touches[0].clientY);
    },
    { capture: true, passive: true },
  );
  addEventListener('touchmove', (e) => place(e.touches[0].clientX, e.touches[0].clientY), {
    capture: true,
    passive: true,
  });
  addEventListener('touchend', () => (dot.style.opacity = '0'), {
    capture: true,
    passive: true,
  });
};

/** Arrastre táctil real (touchstart/move/end); el navegador desplaza de forma nativa. */
async function touchDrag(cdp, page, { x = 200, y = 640, distance = 420, steps = 22 } = {}) {
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y }],
  });
  for (let i = 1; i <= steps; i++) {
    const eased = 1 - Math.pow(1 - i / steps, 2);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y - distance * eased }],
    });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
}

const sectionTop = (page, id) =>
  page.evaluate((sid) => document.getElementById(sid)?.getBoundingClientRect().top ?? 0, id);
const atBottom = (page) =>
  page.evaluate(() => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4);

async function record(name, contextOptions, script) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    ...contextOptions,
    recordVideo: { dir: `${scratch}/${name}`, size: contextOptions.viewport },
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.text()));
  await page.addInitScript(POINTER_OVERLAY);
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('.hero__img')?.classList.contains('is-loaded'));
  const reachedEnd = await script(page, context);
  const video = page.video();
  await context.close();
  await browser.close();
  const ok = reachedEnd && errors.length === 0;
  if (ok) await copyFile(await video.path(), `${dest}/${name}.webm`);
  console.log(`${name}: ${ok ? 'OK' : 'FALLA'}${errors.length ? ` errores=${JSON.stringify(errors)}` : ''}`);
  return ok;
}

const wheelUntil = async (page, done, { step = 90, every = 70, max = 400 } = {}) => {
  for (let i = 0; i < max && !(await done()); i++) {
    await page.mouse.wheel(0, step);
    await page.waitForTimeout(every);
  }
};

const desktopOk =
  only === 'movil' ||
  (await record('scroll-escritorio-1440', { viewport: { width: 1440, height: 900 } }, async (page) => {
    await page.mouse.move(900, 520);
    await page.waitForTimeout(800);
    await page.mouse.move(1180, 360, { steps: 40 });
    await page.mouse.move(760, 600, { steps: 50 });
    await page.hover('.hero .btn--accent');
    await page.waitForTimeout(700);
    await page.hover('.hero .btn--ghost-dark');
    await page.waitForTimeout(700);
    await page.mouse.move(1000, 520, { steps: 25 });

    await wheelUntil(page, async () => (await sectionTop(page, 'recorrido')) < 80, { step: 80 });
    await page.waitForTimeout(900);
    await wheelUntil(page, async () => (await sectionTop(page, 'soluciones')) < 120, { step: 60, every: 60 });
    await page.waitForTimeout(900);
    for (const id of ['ikolu', 'como-funciona', 'cifras', 'cotiza']) {
      await wheelUntil(page, async () => (await sectionTop(page, id)) < 100);
      await page.waitForTimeout(1100);
    }
    await page.hover('.quote__submit');
    await page.waitForTimeout(400);
    await page.click('.quote__submit');
    await page.waitForTimeout(1600);
    await page.mouse.move(1000, 600, { steps: 20 });
    await wheelUntil(page, () => atBottom(page));
    await page.waitForTimeout(1000);
    const end = await atBottom(page);
    await page.hover('.site-header a[href="/#como-funciona"]');
    await page.waitForTimeout(500);
    await page.click('.site-header a[href="/#como-funciona"]');
    await page.waitForTimeout(2600);
    return end;
  }));

const mobileOk =
  only === 'escritorio' ||
  (await record(
    'scroll-movil-390',
    {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    },
    async (page, context) => {
      const cdp = await context.newCDPSession(page);
      await page.waitForTimeout(1200);
      for (let i = 0; i < 90 && !(await atBottom(page)); i++) {
        await touchDrag(cdp, page, { distance: 420 });
        await page.waitForTimeout(280);
      }
      await page.waitForTimeout(800);
      const end = await atBottom(page);
      await page.tap('.site-header .menu-button');
      await page.waitForTimeout(900);
      await page.tap('#menu-movil a[href="/#como-funciona"]');
      await page.waitForTimeout(2200);
      return end;
    },
  ));

if (!desktopOk || !mobileOk) process.exit(1);
