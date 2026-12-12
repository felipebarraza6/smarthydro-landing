import { chromium } from 'playwright';
const out = process.argv[2] || '/tmp/eshots';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [name, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto('http://127.0.0.1:4399/#equipos', { waitUntil: 'networkidle' });
  for (const tab of ['logger', 'caudalimetro', 'pozo']) {
    await p.click('#tab-' + tab);
    await p.evaluate(() => { const e = document.querySelector('.equip__panel:not([hidden]) .equip__stage'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - (innerWidth < 600 ? 140 : 120)); });
    await p.waitForTimeout(2600);
    await p.screenshot({ path: out + '/desarme-' + tab + '-' + name + '.png' });
  }
  await p.close();
}
await b.close();
