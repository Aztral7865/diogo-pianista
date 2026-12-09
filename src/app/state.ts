// Máquina de estados: um estado ativo por vez. Pedidos feitos durante uma transição
// não quebram a cena: o último pedido fica na fila e roda quando a transição termina.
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

export type TransitionHandler = (from: StateName, to: StateName) => Promise<void>;

export class StateMachine {
  current: StateName = 'loading';
  private busy = false;
  private queued: StateName | null = null;
  private listeners = new Set<(s: StateName) => void>();

  constructor(private handler: TransitionHandler) {
    root.dataset.state = this.current;
  }

  get isBusy(): boolean { return this.busy; }

  onChange(fn: (s: StateName) => void): void { this.listeners.add(fn); }

  async go(to: StateName): Promise<void> {
    if (to === this.current && !this.busy) return;
    if (this.busy) { this.queued = to; return; }
    if (!ALLOWED[this.current].includes(to)) return;
    const from = this.current;
    this.busy = true;
    this.current = to;
    root.dataset.state = to;
    root.dataset.busy = 'true';
    this.listeners.forEach((fn) => fn(to));
    try {
      await this.handler(from, to);
    } finally {
      this.busy = false;
      delete root.dataset.busy;
    }
    const next = this.queued;
    this.queued = null;
    if (next && next !== this.current) await this.go(next);
  }
}
