// Capturas 3D de Operación (pasos) y Sectores. Uso: node scripts/qa/v3d-ops-sec.mjs <carpeta> [anchos]
import { chromium } from 'playwright';
const out = process.argv[2] || '/tmp/v3d';
const widths = (process.argv[3] || '1440,390').split(',').map(Number);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const w of widths) {
  const h = w < 600 ? 844 : w === 1280 ? 800 : 900;
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://127.0.0.1:4399/', { waitUntil: 'networkidle' });
  await p.mouse.move(10, 10); await p.mouse.move(20, 20);
  const go = async (id, sel) => p.evaluate(([id, sel]) => { const e = document.getElementById(id); e.querySelectorAll('[data-reveal]').forEach((x) => x.classList.add('is-in')); const r = e.querySelector(sel).getBoundingClientRect(); window.scrollTo(0, r.top + scrollY - 90); }, [id, sel]);
  await go('operacion', '.ops__bar');
  try { await p.waitForSelector('.ops__stage.is-3d', { timeout: 20000 }); } catch { console.log('ops sin 3d', w); }
  await p.click('.ops__play').catch(() => {});
  for (const s of [0, 1, 4, 6]) {
    await p.evaluate((s) => document.querySelector('[data-steps]:not([hidden]) [data-step-btn="' + s + '"]')?.click(), s);
    await go('operacion', '.ops__bar'); await p.waitForTimeout(2600);
    await p.screenshot({ path: out + '/ops-paso' + (s + 1) + '-' + w + '.png' }); console.log('shot ops', s, w);
  }
  await go('sectores', '.sec-s__map');
  try { await p.waitForSelector('.sec-s__map.is-3d', { timeout: 20000 }); } catch { console.log('sec sin 3d', w); }
  await p.waitForTimeout(2200);
  await p.evaluate(() => document.querySelector('[data-sec-item="energia"]')?.dispatchEvent(new MouseEvent('mouseenter')));
  await p.waitForTimeout(800);
  await p.screenshot({ path: out + '/sectores-' + w + '.png' }); console.log('shot sec', w);
  await p.close();
}
await b.close();
console.log('ok');
