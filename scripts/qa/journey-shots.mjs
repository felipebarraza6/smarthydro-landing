import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:4399/';
const out = process.argv[3] || '/tmp/jshots';
const only = process.argv[4];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errs = [];
for (const [name, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
  if (only && only !== name) continue;
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => errs.push(name + ' ' + e));
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const n = await p.evaluate(() => document.querySelectorAll('.jr [data-card]').length);
  for (let i = 0; i < n; i++) {
    await p.evaluate((i) => { const r = document.querySelector('.jr'); const top = r.getBoundingClientRect().top + scrollY; const len = r.offsetHeight - innerHeight; const n = document.querySelectorAll('.jr [data-card]').length; window.scrollTo(0, top + ((i + 0.5) / n) * len); }, i);
    await p.waitForTimeout(1600);
    await p.screenshot({ path: out + '/recorrido-' + String(i + 1).padStart(2, '0') + '-' + name + '.png' });
  }
  await p.close();
}
await b.close();
console.log(errs.length ? errs.join('\n') : 'ok');
