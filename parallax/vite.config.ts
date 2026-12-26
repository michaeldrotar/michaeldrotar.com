import { defineConfig, type Plugin } from 'vite'

/** Serve /parallax/play without a trailing slash, as the website does. */
const cleanUrls: Plugin = {
  name: 'clean-urls',
  configureServer: (s) => void s.middlewares.use(rewrite),
  configurePreviewServer: (s) => void s.middlewares.use(rewrite),
}
function rewrite(req: { url?: string }, _res: unknown, next: () => void) {
  if (req.url) req.url = req.url.replace(/^\/parallax(\/play)?(?=$|\?)/, '/parallax$1/')
  next()
}

export default defineConfig({
  base: '/parallax/',
  plugins: [cleanUrls],
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: {
    outDir: '../public/parallax',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    rollupOptions: { input: ['index.html', 'play/index.html'] },
  },
})
