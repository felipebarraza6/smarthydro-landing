// Desarme: vista normal y girada. Uso: node scripts/qa/giro.mjs <carpeta>
import { chromium } from 'playwright';
const out = process.argv[2] || '/tmp/giro';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [name, w, h] of [['1440', 1440, 900], ['390', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto('http://127.0.0.1:4399/#equipos', { waitUntil: 'networkidle' });
  for (const tab of ['logger', 'caudalimetro', 'pozo']) {
    await p.click('#tab-' + tab);
    await p.evaluate(() => document.querySelector('.equip__panel:not([hidden]) .equip__stage').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(1800);
    const st = await p.$('.equip__panel:not([hidden]) .equip__stage');
    await st.screenshot({ path: out + '/desarme-' + tab + '-' + name + '.png' });
    await p.click('.equip__turn');
    await p.waitForTimeout(1200);
    await st.screenshot({ path: out + '/desarme-' + tab + '-girado-' + name + '.png' });
    await p.click('.equip__turn');
    await p.waitForTimeout(900);
  }
  await p.close();
}
await b.close();
console.log('ok');
