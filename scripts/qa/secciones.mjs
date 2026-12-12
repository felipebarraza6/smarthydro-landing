// Captura secciones puntuales a 1440, 1280 y 390. Uso: node scripts/qa/secciones.mjs <carpeta> id1,id2
import { chromium } from 'playwright';
const out = process.argv[2] || '/tmp/sec';
const ids = (process.argv[3] || 'como-funciona,datos,operacion').split(',');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [name, w, h] of [['1440', 1440, 900], ['1280', 1280, 800], ['390', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto('http://127.0.0.1:4399/', { waitUntil: 'networkidle' });
  for (const id of ids) {
    await p.evaluate((id) => { const e = document.getElementById(id); e.scrollIntoView({ block: 'start' }); e.querySelectorAll('[data-reveal]').forEach((x) => x.classList.add('is-in')); }, id);
    await p.waitForTimeout(1500);
    const el = await p.$('#' + id);
    await el.screenshot({ path: out + '/' + id + '-' + name + '.png' });
  }
  await p.close();
}
await b.close();
console.log('ok');
