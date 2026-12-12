/**
 * Mide CLS, tareas largas y tiempos de cuadro mientras se recorre la página completa con rueda,
 * trackpad (deltas finos a 60 Hz) y arrastres táctiles en móvil.
 * Uso: node scripts/qa/scroll-perf.mjs [url] [escritorio|movil]
 */
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://127.0.0.1:4321/';
const browser = await chromium.launch();

const OBSERVERS = () => {
  const m = { cls: 0, shifts: [], longTasks: [], frames: [] };
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue;
      m.cls += e.value;
      m.shifts.push({
        value: e.value,
        nodes: e.sources?.map((s) => s.node?.className || s.node?.nodeName).filter(Boolean),
      });
    }
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) m.longTasks.push({ start: e.startTime, duration: e.duration });
  }).observe({ type: 'longtask', buffered: true });
  let last = 0;
  let recording = false;
  const tick = (t) => {
    if (recording && last) m.frames.push(t - last);
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__perf = {
    m,
    start() {
      m.frames.length = 0;
      m.longTasks.length = 0;
      last = 0;
      recording = true;
      this.t0 = performance.now();
    },
    stop() {
      recording = false;
      const f = [...m.frames].sort((a, b) => a - b);
      const pct = (p) => f[Math.min(f.length - 1, Math.floor(p * f.length))] ?? 0;
      return {
        frames: f.length,
        p50: +pct(0.5).toFixed(1),
        p95: +pct(0.95).toFixed(1),
        over33: f.filter((x) => x > 33.4).length,
        longTasks: m.longTasks.filter((t) => t.start >= this.t0).length,
        longestTask: Math.round(Math.max(0, ...m.longTasks.filter((t) => t.start >= this.t0).map((t) => t.duration))),
        cls: +m.cls.toFixed(4),
        shifts: m.shifts.slice(0, 5),
        mode: document.querySelector('#recorrido')?.getAttribute('data-mode'),
      };
    },
  };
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

const atBottom = (page) =>
  page.evaluate(() => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4);

async function desktop() {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  await page.addInitScript(OBSERVERS);
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await page.mouse.move(720, 450);

  await page.evaluate(() => window.__perf.start());
  for (let i = 0; i < 600 && !(await atBottom(page)); i++) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(1200);
  const wheel = {
    ...(await page.evaluate(() => window.__perf.stop())),
    reachedEnd: await atBottom(page),
  };

  await page.evaluate(() => window.__lenis?.scrollTo(0, { immediate: true }) ?? window.scrollTo(0, 0));
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__perf.start());
  const pattern = [2, 4, 8, 14, 22, 30, 36, 40, 40, 38, 34, 28, 22, 16, 10, 6, 3, 1];
  for (let i = 0; i < 400 && !(await atBottom(page)); i++) {
    for (const d of pattern) {
      await page.mouse.wheel(0, d);
      await page.waitForTimeout(16);
    }
  }
  await page.waitForTimeout(1200);
  const trackpad = {
    ...(await page.evaluate(() => window.__perf.stop())),
    reachedEnd: await atBottom(page),
  };
  await context.close();
  return { wheel, trackpad };
}

async function mobile() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.addInitScript(OBSERVERS);
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const cdp = await context.newCDPSession(page);
  await page.evaluate(() => window.__perf.start());
  for (let i = 0; i < 120 && !(await atBottom(page)); i++) {
    await touchDrag(cdp, page, { x: 195, y: 680, distance: 520, steps: 18 });
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(1200);
  const touch = {
    ...(await page.evaluate(() => window.__perf.stop())),
    reachedEnd: await atBottom(page),
  };
  await context.close();
  return { touch };
}

const only = process.argv[3];
const results = {
  ...(only !== 'movil' ? await desktop() : {}),
  ...(only !== 'escritorio' ? await mobile() : {}),
};
await browser.close();
console.log(JSON.stringify(results, null, 2));
