// Capturas de la escena 3D del recorrido (y hero). Uso: node scripts/qa/v3d.mjs <carpeta> [anchos]
import { chromium } from 'playwright';
const out = process.argv[2] || '/tmp/v3d';
const widths = (process.argv[3] || '1440,1280,390').split(',').map(Number);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const shot = async (p, n) => { await p.waitForTimeout(1900); await p.screenshot({ path: out + '/' + n + '.png' }); console.log('shot', n); };
for (const w of widths) {
  const h = w < 600 ? 844 : w === 1280 ? 800 : 900;
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  await p.goto('http://127.0.0.1:4399/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  await p.mouse.move(w / 2, h / 2); await p.mouse.move(w / 2 + 20, h / 2 + 10);
  try { await p.waitForSelector('.hero.is-3d', { timeout: 40000 }); await shot(p, 'hero-' + w); } catch { console.log('hero sin 3d', w); await shot(p, 'hero-svg-' + w); }
  await p.evaluate(() => { const r = document.getElementById('recorrido'); window.scrollTo(0, r.getBoundingClientRect().top + scrollY + 5); });
  try { await p.waitForSelector('.jr.is-3d', { timeout: 20000 }); } catch { console.log('sin 3d', w); }
  await shot(p, 'rec-' + w);
  if (w === 1440 || w === 390) {
    const go = async (i, n) => { await p.evaluate((i) => window.dispatchEvent(new CustomEvent('journey:go', { detail: i })), i); await p.waitForTimeout(1500); await shot(p, n + '-' + w); };
    await go(1, 'rec-acuifero'); await go(6, 'rec-caudalimetro'); await go(7, 'rec-logger');
    await go(0, 'rec-captacion');
    if (w === 1440) {
      const box = await p.$eval('.jr__3d canvas', (c) => { const r = c.getBoundingClientRect(); return [r.x + r.width * 0.65, r.y + r.height * 0.5]; });
      await p.mouse.move(box[0], box[1]); await p.mouse.down(); await p.mouse.move(box[0] - 260, box[1] - 60, { steps: 12 }); await p.mouse.up();
      await shot(p, 'rec-angulo2-' + w);
      await p.mouse.move(box[0], box[1]); await p.mouse.down(); await p.mouse.move(box[0] + 420, box[1] + 40, { steps: 12 }); await p.mouse.up();
      await shot(p, 'rec-angulo3-' + w);
      await p.click('[data-v3d="reset"]'); await p.waitForTimeout(600);
    }
    await p.click('[data-v3d="explode"]'); await p.waitForTimeout(1200);
    await shot(p, 'rec-desarmado-' + w);
    await p.click('[data-v3d="explode"]');
  }
  await p.close();
}
await b.close();
console.log('ok');
