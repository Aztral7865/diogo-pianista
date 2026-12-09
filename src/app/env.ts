// Leitura do ambiente: parâmetros de URL, preferências do sistema e caminhos de assets.

export const params = new URLSearchParams(location.search);

/** Modo de depuração: ?debug=calib (calibração do Sobre), ?debug=cam (câmera livre), ?debug=perf. */
export const debugMode = params.get('debug');

const reducedMotionQuery = matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = (): boolean => reducedMotionQuery.matches || params.has('calmo');

export const isCoarsePointer = (): boolean => matchMedia('(hover: none), (pointer: coarse)').matches;

/** Caminho de um arquivo de public/ respeitando o base do Vite (GitHub Pages). */
export const asset = (path: string): string => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;

export const root = document.documentElement;

export function announce(message: string): void {
  const el = document.querySelector<HTMLElement>('[data-announcer]');
  if (!el) return;
  el.textContent = '';
  window.setTimeout(() => { el.textContent = message; }, 60);
}
