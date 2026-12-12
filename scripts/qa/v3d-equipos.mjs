// Capturas del desarme 3D de Equipos. Uso: node scripts/qa/v3d-equipos.mjs <carpeta> [anchos]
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
  const go = async () => { await p.evaluate(() => { const e = document.getElementById('equipos'); e.querySelectorAll('[data-reveal]').forEach((x) => x.classList.add('is-in')); const r = e.querySelector('.equip__ui').getBoundingClientRect(); window.scrollTo(0, r.top + scrollY - 90); }); };
  await go();
  try { await p.waitForSelector('[data-panel="logger"] .equip__stage.is-3d', { timeout: 20000 }); } catch { console.log('sin 3d', w); }
  await p.waitForTimeout(2500);
  await p.screenshot({ path: out + '/equipos-logger-' + w + '.png' }); console.log('shot logger', w);
  for (const t of ['caudalimetro', 'pozo']) {
    await p.click('[data-tab="' + t + '"]');
    try { await p.waitForSelector('[data-panel="' + t + '"] .equip__stage.is-3d', { timeout: 20000 }); } catch { console.log('sin 3d', t); }
    await go(); await p.waitForTimeout(2500);
    await p.screenshot({ path: out + '/equipos-' + t + '-' + w + '.png' }); console.log('shot', t, w);
  }
  await p.click('.equip__toggle'); await p.waitForTimeout(2200);
  await p.screenshot({ path: out + '/equipos-pozo-armado-' + w + '.png' });
  await p.close();
}
await b.close();
console.log('ok');
