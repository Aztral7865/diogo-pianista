import { defineConfig } from '@playwright/test';

// Os testes rodam contra o build de produção (vite preview), no mesmo caminho do GitHub Pages.
// A cena 3D precisa de GPU de verdade: no Windows, o ANGLE com Direct3D 11. Sem GPU (SwiftShader) os testes
// passam, mas devagar e no nível de qualidade baixo; o FPS medido assim não vale como medida real.
const gpu = process.platform === 'win32'
  ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
  : ['--enable-gpu', '--ignore-gpu-blocklist'];

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 150_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173/diogo-pianista/',
    launchOptions: { args: gpu },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && npx vite preview --host 127.0.0.1',
    url: 'http://127.0.0.1:4173/diogo-pianista/',
    reuseExistingServer: true,
    timeout: 240_000,
  },
});
