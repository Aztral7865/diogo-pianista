// Máquina de estados: um estado ativo por vez. Entre a partitura e as seções, um pedido feito no meio
// de uma transição muda o rumo na hora: a transição em curso é abandonada onde está (signal) e a nova
// parte dali, sem esperar a câmera chegar. A abertura e a revelação vão até o fim (a revelação tem o
// "Pular"); um pedido feito nelas espera, e vale o último.
import { root } from './env';
import type { SectionId } from './config';

export type StateName = 'loading' | 'intro' | 'reveal' | 'menu' | SectionId;
export const SECTION_IDS: SectionId[] = ['sobre', 'aulas', 'eventos', 'contato'];

export const isSection = (s: string): s is SectionId => (SECTION_IDS as string[]).includes(s);

const ALLOWED: Record<StateName, StateName[]> = {
  loading: ['intro', 'menu'],
  intro: ['reveal', 'menu'],
  reveal: ['menu'],
  menu: [...SECTION_IDS],
  sobre: ['menu', 'aulas', 'eventos', 'contato'],
  aulas: ['menu', 'sobre', 'eventos', 'contato'],
  eventos: ['menu', 'sobre', 'aulas', 'contato'],
  contato: ['menu', 'sobre', 'aulas', 'eventos'],
};

const retargetable = (s: StateName): boolean => s === 'menu' || isSection(s);

/** signal é abortado quando um pedido novo substitui a transição: ela para de esperar e sai. */
export type TransitionHandler = (from: StateName, to: StateName, signal: AbortSignal) => Promise<void>;

export class StateMachine {
  current: StateName = 'loading';
  private busy = false;
  private queued: StateName | null = null;
  private abort: AbortController | null = null;
  private listeners = new Set<(s: StateName) => void>();

  constructor(private handler: TransitionHandler) {
    root.dataset.state = this.current;
  }

  get isBusy(): boolean { return this.busy; }

  onChange(fn: (s: StateName) => void): void { this.listeners.add(fn); }

  async go(to: StateName): Promise<void> {
    if (this.busy) {
      // vale o último pedido; pedir de novo o destino em curso desfaz o que estava esperando
      this.queued = to === this.current ? null : to;
      if (this.queued && retargetable(this.current) && ALLOWED[this.current].includes(to)) this.abort?.abort();
      return;
    }
    if (to === this.current || !ALLOWED[this.current].includes(to)) return;
    const from = this.current;
    const abort = new AbortController();
    this.abort = abort;
    this.busy = true;
    this.current = to;
    root.dataset.state = to;
    root.dataset.busy = 'true';
    this.listeners.forEach((fn) => fn(to));
    try {
      await this.handler(from, to, abort.signal);
    } finally {
      this.busy = false;
      this.abort = null;
      delete root.dataset.busy;
    }
    const next = this.queued;
    this.queued = null;
    if (next && next !== this.current) await this.go(next);
  }
}
