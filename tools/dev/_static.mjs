import { chromium } from '@playwright/test';
const out = process.argv[2];
const browser = await chromium.launch();
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  await page.goto('http://127.0.0.1:5173/diogo-pianista/?estatico');
  await page.waitForLoadState('networkidle');
  // as fotos carregam sob demanda: rola a página inteira antes da captura
  for (let y = 0; y < 8000; y += 600) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(120); }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => ({ cls: document.documentElement.className, state: document.documentElement.dataset.state, height: document.body.scrollHeight, inert: document.querySelectorAll('[inert]').length }));
  await page.screenshot({ path: `${out}/static-${w}.png`, fullPage: true });
  console.log(w, JSON.stringify(info), errs.join(' | ') || 'ok');
  await page.close();
}
// sem JavaScript: o HTML sozinho tem de servir
const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:5173/diogo-pianista/');
await p.waitForTimeout(800);
await p.screenshot({ path: `${out}/nojs-1440.png` });
console.log('nojs', await p.evaluate(() => 0).catch(() => 'js off'));
await browser.close();
