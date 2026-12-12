import { chromium } from 'playwright';
const url = 'http://127.0.0.1:4399/';
const out = '/workspace/landing/v6/capturas';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errs = [];
for (const [name, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => errs.push(name + ' ' + e));
  p.on('console', (m) => m.type() === 'error' && errs.push(name + ' ' + m.text()));
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: out + '/01-hero-' + name + '.png' });
  const go = async (id) => { await p.evaluate((id) => { const sec = document.getElementById(id); const el = sec.querySelector('.equip__ui, .tx__grid, .ik__flow, .infra__grid, .ops__bar, .cmp__grid, .sec-s__grid, .stats__grid, form, h2') || sec; window.scrollTo(0, el.getBoundingClientRect().top + scrollY - (innerWidth < 600 ? 80 : 110)); }, id); await p.waitForTimeout(1800); };
  await go('equipos'); await p.waitForTimeout(800);
  await p.screenshot({ path: out + '/02-logger-desarmado-' + name + '.png', fullPage: false });
  await p.click('[data-panel="logger"] [data-part="chip"]', { force: true }).catch(() => {});
  await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector('[data-panel="logger"] .equip__card')?.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(400);
  await p.screenshot({ path: out + '/03-logger-chip-' + name + '.png' });
  await go('equipos');
  await p.click('#tab-caudalimetro');
  await p.waitForTimeout(1200);
  await p.screenshot({ path: out + '/04-caudalimetro-' + name + '.png' });
  await go('transmision');
  for (const m of ['celular', 'local', 'satelite']) {
    await p.click('input[value="' + m + '"]', { force: true });
    await p.waitForTimeout(900);
    await p.screenshot({ path: out + '/05-transmision-' + m + '-' + name + '.png' });
  }
  for (const [i, id] of [[6, 'ikolu'], [7, 'como-funciona'], [8, 'operacion'], [9, 'cumplimiento'], [10, 'sectores'], [11, 'cifras'], [12, 'cotiza']]) {
    await go(id);
    await p.screenshot({ path: out + '/' + String(i).padStart(2, '0') + '-' + id + '-' + name + '.png' });
  }
  await go('operacion');
  await p.click('[data-case-btn="corte"]');
  await p.click('[data-steps="corte"] [data-step-btn="2"]');
  await p.waitForTimeout(1000);
  await p.screenshot({ path: out + '/08b-operacion-corte-ticket-' + name + '.png' });
  await p.close();
}
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
await p.goto(url, { waitUntil: 'networkidle' });
await p.screenshot({ path: out + '/13-reduced-motion-desktop.png' });
await b.close();
console.log(errs.length ? errs.join('\n') : 'sin errores de consola');
