import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { FIRST } from './src/i18n/first.js'

// The first screen always needs both files of Host Grotesk. The ₹ sign is in the second one.
const preloadFonts = {
  name: 'preload-fonts',
  transformIndexHtml: (_, { bundle = {} }) => Object.keys(bundle).filter((f) => /host-grotesk-latin(-ext)?-wght-normal/.test(f))
    .map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: `/${f}` }, injectTo: 'head' })),
}

// en.json is one file for people and two for browsers: i18n/now.js gets what the first pages need, and i18n/later.js the rest.
const WORDS = fileURLToPath(new URL('./src/i18n/en.json', import.meta.url))
const splitWords = {
  name: 'split-words',
  enforce: 'pre',
  resolveId: (to, from) => { const half = to === './en.json' && /\/i18n\/(now|later)\.js$/.exec(from)?.[1]; return half ? `\0words-${half}` : null },
  load(id) {
    if (!id.startsWith('\0words-')) return
    this.addWatchFile(WORDS)
    const parts = Object.entries(JSON.parse(readFileSync(WORDS, 'utf8'))).filter(([part]) => FIRST.includes(part) === id.endsWith('now'))
    return `export default ${JSON.stringify(Object.fromEntries(parts))}`
  },
}

// /parts shows every shared part in every state. It is there while someone builds, and in a build for tests: PARTS=true npm run build.
export default defineConfig(({ command }) => ({
  root: import.meta.dirname,
  define: { __PARTS__: command === 'serve' || process.env.PARTS === 'true' },
  plugins: [splitWords, react(), tailwindcss(), preloadFonts],
  build: { assetsInlineLimit: 0 },
}))
