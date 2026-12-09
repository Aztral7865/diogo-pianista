import type { Page } from '@playwright/test';

/** Espera a máquina de estados chegar a um estado e terminar a transição. */
export async function waitForState(page: Page, state: string, timeout = 90_000): Promise<void> {
  await page.waitForFunction(
    (s) => document.documentElement.dataset.state === s && !document.documentElement.dataset.busy,
    state,
    { timeout },
  );
}

/** Junta erros e avisos do console e exceções da página. O site não deve emitir nenhum. */
export function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`exceção: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`);
  });
  return problems;
}

export const SECTIONS = [
  { id: 'sobre', title: 'Prelúdio' },
  { id: 'aulas', title: 'Estudos' },
  { id: 'eventos', title: 'Noturno' },
  { id: 'contato', title: 'Coda' },
] as const;
