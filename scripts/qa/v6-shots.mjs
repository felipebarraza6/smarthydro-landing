import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:4399/';
const out = process.argv[3] || '/tmp/shots';
const sel = (process.argv[4] || '').split(',').filter(Boolean);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [name, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2200);
  await p.screenshot({ path: out + '/hero-' + name + '.png' });
  for (const s of sel) {
    const el = await p.$('#' + s);
    if (!el) continue;
    await el.scrollIntoViewIfNeeded();
    await p.waitForTimeout(1500);
    await el.screenshot({ path: out + '/' + s + '-' + name + '.png' });
  }
  if (errs.length) console.log(name, 'ERRORS', errs.join('\n'));
  await p.close();
}
await b.close();
