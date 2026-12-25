import { defineConfig } from 'vite';

export default defineConfig({
  base: '/riftwright/',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: { outDir: '../public/riftwright', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 2000 },
});
