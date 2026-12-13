import { chromium } from 'playwright';
const out = process.argv[2];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
for (const w of [1440, 1280, 1024, 390]) {
  const mob = w < 600;
  const p = await (await b.newContext({ viewport: { width: w, height: mob ? 844 : w === 1280 ? 800 : 900 }, hasTouch: mob, isMobile: mob })).newPage();
  await p.goto('http://127.0.0.1:4399/', { waitUntil: 'networkidle' });
  if (mob) await p.touchscreen.tap(200, 300); else { await p.mouse.move(w * 0.6, 400); await p.mouse.move(w * 0.6 + 10, 410); }
  try { await p.waitForFunction(() => document.querySelector('.hero__3d')?.__v, null, { timeout: 40000 }); } catch {}
  await p.waitForTimeout(3500);
  await p.screenshot({ path: out + '/hero-default-' + w + '.png' });
  await p.evaluate(() => document.querySelector('.hero__3d')?.__v?.isolate('senal'));
  await p.waitForTimeout(4000);
  await p.screenshot({ path: out + '/hero-sep-ikolu-' + w + '.png' });
  await p.close();
}
await b.close();
