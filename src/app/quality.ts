// Nível de qualidade: heurística inicial (GPU, memória, tela) e rebaixamento por FPS medido.
import { params } from './env';
import { sceneConfig, type QualityProfile, type QualityTier } from './config';

const ORDER: QualityTier[] = ['low', 'medium', 'high'];

function gpuName(gl: WebGL2RenderingContext): string {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  return String(name ?? '').toLowerCase();
}

export function detectTier(gl: WebGL2RenderingContext): QualityTier {
  const forced = params.get('q');
  if (forced === 'high' || forced === 'medium' || forced === 'low') return forced;

  const gpu = gpuName(gl);
  if (/swiftshader|llvmpipe|software|basic render|microsoft basic/.test(gpu)) return 'low';

  const nav = navigator as Navigator & { deviceMemory?: number };
  const memory = nav.deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 4;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const smallScreen = Math.min(screen.width, screen.height) < 820;

  if (memory <= 2 || cores <= 2) return 'low';
  if (coarse && smallScreen) {
    return /apple gpu|adreno \(tm\) 7|adreno \(tm\) 8|mali-g7[1-9]|mali-g[89]|immortalis|xclipse/.test(gpu) ? 'medium' : 'low';
  }
  if (/intel/.test(gpu) && !/arc|iris xe/.test(gpu)) return 'medium';
  return 'high';
}

export function profileOf(tier: QualityTier): QualityProfile {
  return sceneConfig.quality[tier];
}

export function lowerTier(tier: QualityTier): QualityTier {
  return ORDER[Math.max(0, ORDER.indexOf(tier) - 1)];
}

/**
 * Mede o tempo médio de quadro numa janela e avisa uma única vez se a máquina não aguenta.
 * FPS medido em navegador sem GPU (headless) não é real: nesses casos a heurística já escolheu 'low'.
 */
export class FrameBudget {
  private samples: number[] = [];
  private fired = false;

  constructor(private limitMs: number, private onOverBudget: () => void) {}

  push(dtMs: number): void {
    if (this.fired || dtMs > 250) return;
    this.samples.push(dtMs);
    if (this.samples.length < 90) return;
    const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    this.samples.length = 0;
    if (avg > this.limitMs) {
      this.fired = true;
      this.onOverBudget();
    }
  }

  reset(): void { this.samples.length = 0; }
}
