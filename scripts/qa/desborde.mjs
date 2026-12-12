import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto('http://127.0.0.1:4399/', { waitUntil: 'networkidle' });
console.log(await p.evaluate(() => { const w = document.documentElement.clientWidth; const out = [document.documentElement.scrollWidth]; document.querySelectorAll('body *').forEach((e) => { const r = e.getBoundingClientRect(); if (r.right > w + 2 && out.length < 12) out.push(e.tagName + '.' + (e.className.baseVal ?? e.className) + ' ' + Math.round(r.right)); }); return out; }));
await b.close();
