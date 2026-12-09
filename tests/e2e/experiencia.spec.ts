import { expect, test, type Page } from '@playwright/test';
import { collectProblems, SECTIONS, waitForState } from './helpers';

const hash = (page: Page) => new URL(page.url()).hash;

test.describe('experiência 3D', () => {
  test('abertura, revelação completa e chegada à partitura', async ({ page }) => {
    const problems = collectProblems(page);
    await page.goto('./');
    // o carregamento aparece desde o primeiro quadro (a tela não fica preta enquanto a cena chega)
    await expect(page.locator('.loader')).toBeVisible();
    await waitForState(page, 'intro');
    await expect(page.locator('html')).toHaveClass(/is-3d/);
    await expect(page.locator('.loader')).toBeHidden();
    await page.getByRole('button', { name: 'Ver o site' }).click();
    await expect(page.getByRole('button', { name: 'Pular' })).toBeVisible();
    // pano (2,4 s) + volta de 360° a 50°/s + chegada: tudo termina sozinho
    await waitForState(page, 'menu', 30_000);
    await expect(page.getByRole('button', { name: 'Pular' })).toBeHidden();
    await expect(page.locator('.masthead')).toBeVisible();
    expect(hash(page)).toBe('#partitura');
    expect(problems).toEqual([]);
  });

  test('"Pular" encerra a revelação no meio da volta', async ({ page }) => {
    await page.goto('./');
    await waitForState(page, 'intro');
    await page.getByRole('button', { name: 'Ver o site' }).click();
    await page.waitForTimeout(3500);
    const started = Date.now();
    await page.getByRole('button', { name: 'Pular' }).click();
    await waitForState(page, 'menu', 10_000);
    expect(Date.now() - started).toBeLessThan(3000);
  });

  test('"Pular para o conteúdo" leva da abertura à partitura, com o foco no primeiro movimento', async ({ page }) => {
    await page.goto('./');
    await waitForState(page, 'intro');
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link')).toBeFocused();
    await page.keyboard.press('Enter');
    await waitForState(page, 'menu', 10_000);
    await expect(page.locator('.score-nav a[href="#sobre"]')).toBeFocused();
    await expect(page.locator('[data-hint-focus]')).toContainText('Prelúdio');
  });

  test('teclado: cada movimento abre, recebe o foco e Esc volta ao mesmo item', async ({ page }) => {
    const problems = collectProblems(page);
    await page.goto('#partitura');
    await waitForState(page, 'menu');
    for (const s of SECTIONS) {
      const link = page.locator(`.score-nav a[href="#${s.id}"]`);
      await link.focus();
      await expect(page.locator('[data-hint-focus]')).toContainText(s.title);
      await page.keyboard.press('Enter');
      await waitForState(page, s.id, 30_000);
      const heading = page.locator(`#${s.id}-titulo`);
      await expect(heading).toBeFocused();
      await expect(heading).toHaveCSS('outline-style', 'solid'); // pelo teclado, o anel mostra onde está o foco
      await expect(heading).toBeInViewport();
      await expect(page.locator('[data-announcer]')).toContainText(s.title);
      expect(hash(page)).toBe(`#${s.id}`);
      await page.keyboard.press('Escape');
      await waitForState(page, 'menu', 30_000);
      await expect(link).toBeFocused();
    }
    expect(problems).toEqual([]);
  });

  test('link direto abre a seção e "Voltar à partitura" funciona', async ({ page }) => {
    await page.goto('#contato');
    await waitForState(page, 'contato');
    await expect(page.locator('#contato-titulo')).toBeInViewport();
    await page.locator('.panel.is-open').getByRole('button', { name: 'Voltar à partitura' }).click();
    await waitForState(page, 'menu', 30_000);
    expect(hash(page)).toBe('#partitura');
  });

  test('o voltar do navegador fecha a seção e volta à partitura', async ({ page }) => {
    const problems = collectProblems(page);
    await page.goto('#partitura');
    await waitForState(page, 'menu');
    await page.evaluate(() => (document.querySelector('.score-nav a[href="#aulas"]') as HTMLElement).click());
    await waitForState(page, 'aulas', 30_000);
    expect(hash(page)).toBe('#aulas');
    await page.goBack();
    await waitForState(page, 'menu', 30_000);
    expect(hash(page)).toBe('#partitura');
    await expect(page.locator('.panel.is-open')).toHaveCount(0);
    await page.goForward();
    await waitForState(page, 'aulas', 30_000);
    await expect(page.locator('#aulas-titulo')).toBeFocused();
    // fechar pela interface desfaz a entrada em vez de empilhar outra
    const entries = await page.evaluate(() => history.length);
    await page.keyboard.press('Escape');
    await waitForState(page, 'menu', 30_000);
    expect(hash(page)).toBe('#partitura');
    expect(await page.evaluate(() => history.length)).toBe(entries);
    expect(problems).toEqual([]);
  });

  test('pedidos durante a transição: vale o último, sem travar', async ({ page }) => {
    const problems = collectProblems(page);
    await page.goto('#partitura');
    await waitForState(page, 'menu');
    const click = (id: string) => page.evaluate((h) => (document.querySelector(`.score-nav a[href="#${h}"]`) as HTMLElement).click(), id);
    await click('aulas');
    await page.waitForTimeout(250);
    await click('eventos');
    await click('contato');
    await waitForState(page, 'contato', 40_000);
    await expect(page.locator('.panel.is-open')).toHaveCount(1);
    await expect(page.locator('#contato-titulo')).toBeInViewport();
    // Esc no meio da ida para outra seção também precisa terminar num estado estável
    await page.locator('.panel.is-open').getByRole('button', { name: 'Voltar à partitura' }).click();
    await waitForState(page, 'menu', 30_000);
    // Mudar de ideia no meio do caminho: a câmera volta dali, sem chegar a abrir o painel de Eventos
    await page.evaluate(() => {
      const w = window as unknown as { abriuPainel: boolean };
      w.abriuPainel = false;
      new MutationObserver(() => { if (document.querySelector('.panel.is-open')) w.abriuPainel = true; })
        .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
    });
    await click('eventos');
    await page.waitForTimeout(400);
    const t0 = Date.now();
    await page.keyboard.press('Escape');
    await waitForState(page, 'menu', 40_000);
    // esperando a chegada e o painel, a volta levava ~4,5 s; mudando o rumo, é só o caminho (~2 s)
    expect(Date.now() - t0).toBeLessThan(3_500);
    expect(await page.evaluate(() => (window as unknown as { abriuPainel: boolean }).abriuPainel)).toBe(false);
    await expect(page.locator('.panel.is-open')).toHaveCount(0);
    // No Sobre: sair no meio da materialização e voltar logo em seguida abre a seção normalmente
    await click('sobre');
    await page.waitForTimeout(3_000);
    await page.keyboard.press('Escape');
    await waitForState(page, 'menu', 10_000);
    await click('sobre');
    await waitForState(page, 'sobre', 20_000);
    await expect(page.locator('#sobre-titulo')).toBeFocused();
    expect(problems).toEqual([]);
  });
});

test.describe('movimento reduzido', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('a revelação vira um esmaecer curto e as seções abrem por corte', async ({ page }) => {
    const problems = collectProblems(page);
    await page.goto('./');
    await waitForState(page, 'intro');
    let started = Date.now();
    await page.getByRole('button', { name: 'Ver o site' }).click();
    await waitForState(page, 'menu', 10_000);
    expect(Date.now() - started).toBeLessThan(4000);
    await page.locator('.score-nav a[href="#sobre"]').focus();
    started = Date.now();
    await page.keyboard.press('Enter');
    await waitForState(page, 'sobre', 10_000);
    expect(Date.now() - started).toBeLessThan(3000);
    await expect(page.locator('#sobre-titulo')).toBeFocused();
    expect(problems).toEqual([]);
  });
});

test.describe('celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('tocar num movimento da partitura abre a seção, em folha de baixo', async ({ page }) => {
    const problems = collectProblems(page);
    await page.goto('#partitura');
    await waitForState(page, 'menu');
    // acha um ponto sobre "Estudos" pelo realce que o ponteiro acende na partitura
    const hint = page.locator('[data-hint-focus]');
    let spot: { x: number; y: number } | null = null;
    for (let y = 120; y < 720 && !spot; y += 16) {
      for (let x = 40; x < 360 && !spot; x += 32) {
        await page.mouse.move(x, y);
        if ((await hint.textContent())?.includes('Estudos')) spot = { x, y };
      }
    }
    expect(spot, 'nenhum ponto da partitura acendeu "Estudos"').not.toBeNull();
    await page.mouse.move(5, 5);
    await page.touchscreen.tap(spot!.x, spot!.y);
    await waitForState(page, 'aulas', 30_000);
    const panel = page.locator('.panel.is-open');
    const box = await panel.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(389);
    expect(box!.y).toBeGreaterThan(844 * 0.3);
    await expect(page.locator('#aulas-titulo')).toBeInViewport();
    await expect(page.locator('#aulas-titulo')).toBeFocused();
    await expect(page.locator('#aulas-titulo')).toHaveCSS('outline-style', 'none'); // pelo toque, sem anel
    expect(problems).toEqual([]);
  });
});
