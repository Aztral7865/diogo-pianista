// Painéis das seções: abrem depois que a câmera assenta, recebem o foco e ficam inertes quando fechados.
import type { SectionId } from '../app/config';
import { SECTION_IDS } from '../app/state';

const panelOf = (id: SectionId) => document.querySelector<HTMLElement>(`.panel[data-section="${id}"]`);

export function initPanels(): void {
  SECTION_IDS.forEach((id) => panelOf(id)?.setAttribute('inert', ''));
}

export function openPanel(id: SectionId): void {
  const panel = panelOf(id);
  if (!panel) return;
  panel.removeAttribute('inert');
  panel.classList.add('is-open');
  const scroller = panel.querySelector<HTMLElement>('.panel__scroll');
  if (scroller) scroller.scrollTop = 0;
  const heading = panel.querySelector<HTMLElement>('.panel__title');
  if (heading) {
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
    // se o painel ainda não estiver visível neste quadro, o foco não pega: tenta de novo no próximo
    if (document.activeElement !== heading) requestAnimationFrame(() => heading.focus({ preventScroll: true }));
  }
}

export function closePanels(): Promise<void> {
  const open = document.querySelectorAll<HTMLElement>('.panel.is-open');
  if (!open.length) return Promise.resolve();
  open.forEach((p) => { p.classList.remove('is-open'); p.setAttribute('inert', ''); });
  return new Promise((resolve) => window.setTimeout(resolve, 260));
}

export function setInert(selector: string, inert: boolean): void {
  document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    if (inert) el.setAttribute('inert', ''); else el.removeAttribute('inert');
  });
}
