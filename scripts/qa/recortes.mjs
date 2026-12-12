// Auditoría de recortes a 1440, 1280 y 390: elementos fuera del viewport y textos cortados.
// Uso: node scripts/qa/recortes.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let total = 0;
for (const [w, h] of [[1440, 900], [1280, 800], [390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto('http://127.0.0.1:4399/', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.querySelectorAll('[data-reveal]').forEach((x) => x.classList.add('is-in')));
  const res = await p.evaluate(() => {
    const W = document.documentElement.clientWidth, out = [];
    const vis = (el) => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && el.getClientRects().length; };
    for (const el of document.querySelectorAll('main *:not(.sr-only):not(svg *), header *:not(svg *)')) {
      if (!vis(el) || el.closest('.sr-only, [hidden], [aria-hidden="true"] .sr-only')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if ((own || el.tagName === 'svg' || el.tagName === 'IMG' || el.tagName === 'BUTTON') && (r.right > W + 1 || r.left < -1)) {
        const sec = el.closest('section')?.id || 'header';
        if (el.closest('[aria-hidden="true"], .hp, [tabindex="-1"]') && r.right < 0) continue;
        if (!el.closest('.hero__scene, .jr, .site-header .mobile-menu, .mobile-menu')) out.push(sec + ' ' + el.tagName + '.' + (el.className?.baseVal ?? el.className) + ' [' + Math.round(r.left) + ',' + Math.round(r.right) + ']');
      }
      if (own && el.scrollWidth > el.clientWidth + 2 && ['hidden', 'clip'].includes(getComputedStyle(el).overflowX) && getComputedStyle(el).textOverflow !== 'ellipsis') out.push((el.closest('section')?.id || 'header') + ' cortado ' + el.tagName + ' "' + el.textContent.trim().slice(0, 30) + '"');
    }
    return [...new Set(out)].slice(0, 25);
  });
  total += res.length;
  console.log(w + ': ' + res.length + (res.length ? '\n  ' + res.join('\n  ') : ''));
  await p.close();
}
await b.close();
console.log('total ' + total);
