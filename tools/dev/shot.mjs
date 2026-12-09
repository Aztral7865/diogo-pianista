// Captura uma página local em PNG. Uso: node tools/dev/shot.mjs <url-ou-arquivo> <saida.png> [largura] [altura] [esperaMs]
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [target, out, w = '1440', h = '900', wait = '600'] = process.argv.slice(2);
const url = /^https?:/.test(target) ? target : pathToFileURL(resolve(target)).href;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(+wait);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log('captura salva em', out);
