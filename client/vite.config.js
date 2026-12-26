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

// The sign-in is a night sky, and its first moment would be a white flash between Google's page and ours. So its page has the colour --night
// before any stylesheet is there. A build gets a file of its own for it, signin.html, which server/src/client.js sends.
const atNight = (html) => html.replace('<html ', '<html style="background:#0B1634" ')
const darkSignIn = {
  name: 'dark-sign-in',
  enforce: 'post',
  transformIndexHtml: (html, { originalUrl }) => (/^\/signin(\?|$)/.test(originalUrl ?? '') ? atNight(html) : html),
  generateBundle: { order: 'post', handler(_, bundle) { this.emitFile({ type: 'asset', fileName: 'signin.html', source: atNight(String(bundle['index.html'].source)) }) } },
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
  plugins: [splitWords, react(), tailwindcss(), preloadFonts, darkSignIn],
  build: { assetsInlineLimit: 0 },
}))
