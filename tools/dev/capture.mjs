// Percorre o site num Chromium com GPU real e salva capturas de cada etapa.
// Uso: node tools/dev/capture.mjs <cenario> [largura] [altura] [pasta] [url-base]
// Cenários: intro | revelacao | menu | secoes | hover | tudo
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [scenario = 'tudo', w = '1440', h = '900', outDir = 'docs/capturas/dev', base = 'http://127.0.0.1:5173/diogo-pianista/'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const tag = `${w}x${h}`;

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 900 });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));

const shot = async (name) => {
  const path = join(outDir, `${name}-${tag}.png`);
  await page.screenshot({ path });
  console.log('captura', path);
};
const waitState = (s, timeout = 60000) => page.waitForFunction((st) => document.documentElement.dataset.state === st && !document.documentElement.dataset.busy, s, { timeout });
const sleep = (ms) => page.waitForTimeout(ms);

async function open(hash = '') {
  await page.goto(base + hash, { waitUntil: 'load' });
}

async function intro() {
  await open();
  await waitState('intro');
  await sleep(1800);
  await shot('01-intro');
}

async function revelacao() {
  await open();
  await waitState('intro');
  await sleep(1200);
  await page.click('[data-action="reveal"]');
  for (let i = 1; i <= 9; i++) {
    await sleep(900);
    await shot(`02-revelacao-${String(i).padStart(2, '0')}`);
  }
  await waitState('menu');
  await sleep(1500);
  await shot('03-menu');
}

async function menu() {
  await open('#partitura');
  await waitState('menu');
  await sleep(1800);
  await shot('03-menu');
}

async function hover() {
  await open('#partitura');
  await waitState('menu');
  await sleep(1500);
  const box = await page.evaluate(() => {
    const c = document.getElementById('palco');
    return { w: c.clientWidth, h: c.clientHeight };
  });
  // varre a tela até achar os quatro movimentos da partitura
  const found = new Map();
  for (let y = Math.round(box.h * 0.1); y < box.h * 0.95 && found.size < 4; y += 10) {
    for (let x = Math.round(box.w * 0.3); x < box.w * 0.95; x += 40) {
      await page.mouse.move(x, y);
      const id = await page.evaluate(() => document.getElementById('palco').style.cursor === 'pointer' ? (window.__hovered ?? 'sim') : null);
      if (id && !found.has(y - (y % 60))) { found.set(y - (y % 60), [x, y]); break; }
    }
  }
  let i = 0;
  for (const [, [x, y]] of found) {
    await page.mouse.move(x, y);
    await sleep(700);
    await shot(`04-hover-${++i}`);
  }
}

async function secoes() {
  await open('#partitura');
  await waitState('menu');
  await sleep(800);
  for (const id of ['sobre', 'aulas', 'eventos', 'contato']) {
    await page.evaluate((s) => document.querySelector(`.score-nav a[data-nav="${s}"]`).click(), id);
    await waitState(id);
    await sleep(1200);
    await shot(`05-${id}`);
    await page.evaluate(() => document.querySelector('.panel.is-open [data-nav="menu"]').click());
    await waitState('menu');
    await sleep(300);
  }
}

const run = { intro, revelacao, menu, hover, secoes };
if (scenario === 'tudo') { for (const fn of Object.values(run)) await fn(); }
else await run[scenario]();

const renderer = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2');
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'desconhecido';
});
console.log('GPU:', renderer);
console.log(problems.length ? `Avisos e erros:\n${[...new Set(problems)].join('\n')}` : 'Sem erros no console.');
await browser.close();
