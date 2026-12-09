import { expect, test } from '@playwright/test';
import { collectProblems, SECTIONS } from './helpers';

test.describe('versão estática (sem WebGL ou com ?estatico)', () => {
  test('mostra todo o conteúdo e os contatos certos', async ({ page }) => {
    const problems = collectProblems(page);
    await page.goto('?estatico');
    await expect(page.locator('html')).toHaveClass(/is-static/);
    await expect(page.locator('#palco')).toBeHidden();
    await expect(page.getByRole('heading', { level: 1, name: /Diogo Pianista/ })).toBeVisible();
    for (const s of SECTIONS) {
      await expect(page.getByRole('heading', { level: 2, name: new RegExp(s.title) })).toBeVisible();
    }
    const whatsapp = await page.locator('a[href*="wa.me"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(whatsapp.length).toBeGreaterThan(2);
    for (const href of whatsapp) expect(href).toMatch(/^https:\/\/wa\.me\/5548992183310(\?text=.+)?$/);
    await expect(page.locator('a[href="https://www.instagram.com/diogopiano__/"]').first()).toBeAttached();
    expect(await page.locator('img:not([alt])').count()).toBe(0);
    expect(problems).toEqual([]);
  });

  test('um contato longo, sem espaço para quebrar, fica dentro da coluna em 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('?estatico');
    // o pior caso entra pelo conteúdo, como entraria se o Diogo trocasse o @ por um mais comprido
    const sobra = await page.locator('.channels li:nth-child(2) .channels__value').evaluate((el) => {
      el.textContent = '@diogopianista.criciuma.oficial';
      const coluna = el.closest('.panel__scroll')!.getBoundingClientRect();
      return el.getBoundingClientRect().right - coluna.right;
    });
    expect(sobra).toBeLessThanOrEqual(0.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('sem JavaScript o HTML continua legível e com estilo', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4173/diogo-pianista/');
    await expect(page.getByRole('heading', { level: 2, name: /Prelúdio/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ver o site' })).toBeHidden();
    const titleFont = await page.locator('.intro__title').evaluate((el) => getComputedStyle(el).fontFamily);
    expect(titleFont).toContain('Bodoni');
    await context.close();
  });
});

test.describe('formulário de contato', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('?estatico');
    // window.open de mentira: registra o endereço em vez de abrir uma aba
    await page.evaluate(() => {
      const w = window as typeof window & { aberto?: string | null; bloquear?: boolean };
      w.aberto = null;
      window.open = ((url?: string | URL) => {
        w.aberto = String(url);
        return w.bloquear ? null : ({ opener: window } as unknown as Window);
      }) as typeof window.open;
    });
  });

  const enviar = (page: import('@playwright/test').Page) => page.locator('#form-contato').getByRole('button', { name: 'Enviar pelo WhatsApp' }).click();
  const aberto = (page: import('@playwright/test').Page) => page.evaluate(() => (window as typeof window & { aberto?: string | null }).aberto);

  test('aponta os erros e leva o foco ao primeiro', async ({ page }) => {
    await enviar(page);
    await expect(page.locator('#f-nome')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#f-nome')).toBeFocused();
    await expect(page.locator('[data-error-for="nome"]')).not.toBeEmpty();
    await expect(page.locator('[data-error-for="assunto"]')).not.toBeEmpty();
    await expect(page.locator('[data-error-for="mensagem"]')).not.toBeEmpty();
    await expect(page.locator('[data-error-for="email"]')).toBeEmpty();
    await page.fill('#f-email', 'ana@');
    await page.locator('#f-email').blur();
    await expect(page.locator('[data-error-for="email"]')).not.toBeEmpty();
    expect(await aberto(page)).toBeNull();
  });

  test('abre o WhatsApp do Diogo com a mensagem montada', async ({ page }) => {
    await page.fill('#f-nome', 'Ana Souza');
    await page.fill('#f-email', 'ana@exemplo.com');
    await page.selectOption('#f-assunto', 'Casamento');
    await page.fill('#f-mensagem', 'Casamento em março, em Içara. Você tem data livre?');
    await enviar(page);
    const url = new URL((await aberto(page))!);
    expect(url.origin + url.pathname).toBe('https://wa.me/5548992183310');
    const text = url.searchParams.get('text') ?? '';
    expect(text).toContain('*Assunto:* Casamento');
    expect(text).toContain('*Nome:* Ana Souza');
    expect(text).toContain('*E-mail:* ana@exemplo.com');
    expect(text).toContain('Içara');
    await expect(page.locator('.form__status')).toContainText('abriu no WhatsApp');
    await expect(page.locator('.form__status a')).toHaveAttribute('href', url.href);
  });

  test('se o navegador bloquear a janela, oferece o link', async ({ page }) => {
    await page.evaluate(() => { (window as typeof window & { bloquear?: boolean }).bloquear = true; });
    await page.fill('#f-nome', 'Bruno');
    await page.selectOption('#f-assunto', 'Aulas de piano');
    await page.fill('#f-mensagem', 'Quero começar as aulas em fevereiro.');
    await enviar(page);
    await expect(page.locator('.form__status')).toContainText('bloqueou');
    await expect(page.locator('.form__status a')).toHaveAttribute('href', /wa\.me\/5548992183310/);
  });

  test('a contagem aparece perto do limite da mensagem e avisa quando chega nele', async ({ page }) => {
    const campo = page.locator('#f-mensagem');
    const conta = page.locator('#f-mensagem-conta');
    await campo.fill('Uma mensagem de tamanho comum. '.repeat(20));
    await expect(conta).toBeHidden();
    await campo.fill('Lá vai. '.repeat(140));
    await expect(conta).toHaveText('Restam 80 caracteres.');
    await campo.fill('x'.repeat(1200));
    await expect(conta).toContainText('Limite de 1.200 caracteres');
  });
});
