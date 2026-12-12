import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
await p.goto('http://127.0.0.1:4399/', { waitUntil: 'networkidle' });
await p.addStyleTag({ content: '.site-header,.hero__scroll,.hero__hint,.hero__live{display:none!important}.hero{min-height:630px!important;padding-block:40px!important}' });
await p.waitForTimeout(500);
await p.screenshot({ path: 'public/og-image.jpg', type: 'jpeg', quality: 86 });
await b.close();
