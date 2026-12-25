import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The first screen always needs both files of Host Grotesk. The ₹ sign is in the second one.
const preloadFonts = {
  name: 'preload-fonts',
  transformIndexHtml: (_, { bundle = {} }) => Object.keys(bundle).filter((f) => /host-grotesk-latin(-ext)?-wght-normal/.test(f))
    .map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: `/${f}` }, injectTo: 'head' })),
}

// /parts shows every shared part in every state. It is there while someone builds, and in a build for tests: PARTS=true npm run build.
export default defineConfig(({ command }) => ({
  root: import.meta.dirname,
  define: { __PARTS__: command === 'serve' || process.env.PARTS === 'true' },
  plugins: [react(), tailwindcss(), preloadFonts],
  build: { assetsInlineLimit: 0 },
}))
