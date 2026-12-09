// Gera as imagens de compartilhamento a partir do próprio site:
//   public/apple-touch-icon.png  (180×180, desenhado a partir de public/favicon.svg)
//   public/og.jpg                (1200×630, a cena real na pose de Contato com o nome por cima)
// Uso, com o servidor de desenvolvimento rodando (npx vite --host 127.0.0.1):
//   node tools/dev/social.mjs [url-base]
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const base = process.argv[2] ?? 'http://127.0.0.1:5173/diogo-pianista/';
const GPU = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];

const browser = await chromium.launch({ args: GPU });

// ícone para a tela inicial do iPhone
const svg = await readFile('public/favicon.svg');
const icon = await browser.newPage({ viewport: { width: 180, height: 180 } });
await icon.setContent(`<body style="margin:0"><img width="180" height="180" src="data:image/svg+xml;base64,${svg.toString('base64')}"></body>`);
await icon.screenshot({ path: 'public/apple-touch-icon.png' });

// cartão de compartilhamento
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${base}?q=high#contato`);
await page.waitForFunction(() => document.documentElement.dataset.state === 'contato' && !document.documentElement.dataset.busy, null, { timeout: 90000 });
await page.waitForTimeout(1800);
await page.addStyleTag({
  content: `
    .panel, .masthead, .score-nav, .skip-reveal { visibility: hidden !important; }
    .og { position: fixed; z-index: 50; left: 61%; right: 5%; top: 50%; transform: translateY(-50%); color: var(--c-ivory); }
    .og h1 { font-family: var(--f-display); font-weight: 500; font-size: 84px; line-height: 0.98; letter-spacing: -0.01em; font-variation-settings: 'opsz' 96; margin: 0; }
    .og h1 em { display: block; font-style: italic; font-weight: 400; color: var(--c-stone); }
    .og hr { width: 56px; height: 1px; margin: 30px 0 26px; border: 0; background: var(--c-brass); }
    .og p { font-family: var(--f-ui); font-weight: 500; font-size: 15px; line-height: 1.9; letter-spacing: 0.2em; text-transform: uppercase; color: var(--c-text); margin: 0; }
  `,
});
await page.evaluate(() => {
  const card = document.createElement('div');
  card.className = 'og';
  card.innerHTML = '<h1>Diogo <em>Pianista</em></h1><hr><p>Aulas de piano e teoria<br>Casamentos e eventos<br>Criciúma (SC)</p>';
  document.body.append(card);
});
await page.waitForTimeout(300);
await page.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 86 });
await browser.close();
console.log(errors.length ? errors.join('\n') : 'public/og.jpg e public/apple-touch-icon.png prontos');
