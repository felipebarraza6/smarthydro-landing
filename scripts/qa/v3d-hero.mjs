// Hero 3D: clic real en cada componente (separa en su lugar), cola del primer clic sobre el SVG, Esc y toque en móvil.
// Uso: node scripts/qa/v3d-hero.mjs <carpeta> [anchos]
import { chromium } from 'playwright';
const out = process.argv[2] || '/tmp/h8';
const widths = (process.argv[3] || '1440,390').split(',').map(Number);
const args = ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
const ids = ['cabezal', 'pozo', 'caudalimetro', 'logger', 'estanque', 'senal', 'bomba', 'acuifero', 'capa-suelo', 'capa-arcilla', 'capa-roca', 'columna', 'nivel'];
const settle = (p) => p.waitForFunction(() => document.querySelector('.hero__3d').__v.settled(), null, { timeout: 30000 }).catch(() => console.log('no asentó')).then(() => p.waitForTimeout(250));
const state = (p) => p.evaluate(() => ({ card: !document.querySelector('.hero__card').hidden, name: document.querySelector('.hero__cname').textContent, is3d: document.querySelector('.hero').classList.contains('is-3d') }));
for (const w of widths) {
  const mobile = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: mobile ? 844 : w === 1280 ? 800 : 900 }, hasTouch: mobile, isMobile: mobile });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  // 1) primer clic sobre el SVG antes de que cargue el 3D
  await p.goto('http://127.0.0.1:4399/', { waitUntil: 'networkidle' });
  console.log(w, 'antes', JSON.stringify(await state(p)));
  if (mobile) await p.tap('a[data-equip="logger"]', { force: true }); else await p.click('a[data-equip="logger"]', { force: true });
  try { await p.waitForFunction(() => !document.querySelector('.hero__card').hidden, null, { timeout: 40000 }); } catch {}
  await settle(p);
  console.log(w, 'primer clic (cola)', JSON.stringify(await state(p)));
  await p.screenshot({ path: out + '/hero-sep-cola-logger-' + w + '.png' });
  // Esc reensambla
  await p.keyboard.press('Escape'); await settle(p);
  console.log(w, 'tras Esc', JSON.stringify(await state(p)));
  await p.screenshot({ path: out + '/hero-reensamblado-' + w + '.png' });
  // 2) clic real en cada componente sobre el canvas
  for (const id of ids) {
    await p.keyboard.press('Escape'); await settle(p);
    const xy = await p.evaluate((id) => document.querySelector('.hero__3d').__v.screenOf(id), id);
    if (mobile) await p.touchscreen.tap(xy[0], xy[1]); else { await p.mouse.move(xy[0], xy[1]); await p.waitForTimeout(250); if (id === 'cabezal') await p.screenshot({ path: out + '/hero-hover-' + w + '.png' }); await p.mouse.click(xy[0], xy[1]); }
    await settle(p);
    const s = await state(p);
    console.log(w, id, JSON.stringify(s));
    await p.screenshot({ path: out + '/hero-sep-' + id + '-' + w + '.png' });
    if (id === 'logger') { // clic otra vez reensambla
      if (mobile) await p.touchscreen.tap(...await p.evaluate(() => document.querySelector('.hero__3d').__v.screenOf('logger'))); else await p.mouse.click(...await p.evaluate(() => document.querySelector('.hero__3d').__v.screenOf('logger')));
      await p.waitForTimeout(1500); console.log(w, 'reclic logger', JSON.stringify(await state(p)));
    }
  }
  // clic en espacio vacío
  const box = await p.$eval('.hero__3d', (e) => { const r = e.getBoundingClientRect(); return [r.x + 12, r.y + r.height * 0.5]; });
  if (mobile) await p.touchscreen.tap(box[0], box[1]); else await p.mouse.click(box[0], box[1]);
  await p.waitForTimeout(1500); console.log(w, 'espacio vacío', JSON.stringify(await state(p)));
  await ctx.close();
}
await b.close();
console.log('ok');
