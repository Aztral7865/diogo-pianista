import { defineConfig } from 'vite';

// GitHub Pages publica em https://aztral7865.github.io/diogo-pianista/
export default defineConfig({
  base: process.env.BASE_PATH ?? '/diogo-pianista/',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
  },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
