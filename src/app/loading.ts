// Carregamento com progresso real: os arquivos grandes são lidos em fluxo (bytes recebidos),
// os pequenos contam por item. A tela só sai depois do primeiro quadro desenhado.

export interface Job<T> { url: string; weight: number; run: (onBytes: (fraction: number) => void) => Promise<T>; }

export async function fetchWithProgress(url: string, onBytes: (fraction: number) => void): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Falha ao carregar ${url} (${res.status})`);
  const total = Number(res.headers.get('content-length')) || 0;
  if (!total) { const buf = await res.arrayBuffer(); onBytes(1); return buf; }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onBytes(Math.min(1, received / total));
  }
  const out = new Uint8Array(received);
  let offset = 0;
  for (const c of chunks) { out.set(c, offset); offset += c.length; }
  onBytes(1);
  return out.buffer;
}

export class Progress {
  private parts = new Map<string, { weight: number; value: number }>();
  constructor(private onChange: (fraction: number) => void) {}

  track(key: string, weight: number): (fraction: number) => void {
    this.parts.set(key, { weight, value: 0 });
    return (fraction: number) => {
      const part = this.parts.get(key);
      if (!part) return;
      part.value = Math.max(part.value, fraction);
      this.emit();
    };
  }

  private emit(): void {
    let sum = 0, done = 0;
    this.parts.forEach((p) => { sum += p.weight; done += p.weight * p.value; });
    this.onChange(sum ? done / sum : 0);
  }
}

export class LoaderView {
  private el = document.getElementById('carregando');
  private bar = this.el?.querySelector<HTMLElement>('.loader__bar') ?? null;
  private pct = this.el?.querySelector<HTMLElement>('[data-pct]') ?? null;
  private shown = 0;

  set(fraction: number): void {
    const value = Math.round(fraction * 100);
    if (value <= this.shown && value !== 0) return;
    this.shown = value;
    if (this.bar) this.bar.style.transform = `scaleX(${fraction.toFixed(3)})`;
    if (this.pct) this.pct.textContent = String(value);
    this.el?.setAttribute('aria-valuenow', String(value));
  }

  fail(message: string): void {
    if (this.pct?.parentElement) this.pct.parentElement.textContent = message;
  }
}
