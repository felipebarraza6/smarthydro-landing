// Capturas de Transmisión 3D por red. Uso: node scripts/qa/v3d-tx.mjs <carpeta> [anchos]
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
  await p.evaluate(() => { const e = document.getElementById('transmision'); e.querySelectorAll('[data-reveal]').forEach((x) => x.classList.add('is-in')); const r = e.querySelector('.tx__grid').getBoundingClientRect(); window.scrollTo(0, r.top + scrollY - 80); });
  try { await p.waitForSelector('.tx__stage.is-3d', { timeout: 20000 }); } catch { console.log('sin 3d', w); }
  for (const m of ['celular', 'local', 'satelite']) {
    await p.click('input[value="' + m + '"]', { force: true }); await p.waitForTimeout(2200);
    await p.screenshot({ path: out + '/tx-' + m + '-' + w + '.png' }); console.log('shot', m, w);
  }
  await p.close();
}
await b.close();
console.log('ok');
