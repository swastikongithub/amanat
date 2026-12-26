// The same browser tests setup, with ratings and reviews switched on. The live site has them off.
import { defineConfig } from '@playwright/test'
import base, { beenHere } from './playwright.config.js'

process.env.E2E_PORT ??= '5198'
const PORT = process.env.E2E_PORT

export default defineConfig({
  ...base, testDir: 'e2e/ratings', testIgnore: [], outputDir: `test-results/${PORT}`,
  use: { ...base.use, baseURL: `http://localhost:${PORT}`, storageState: beenHere(PORT) },
  webServer: { ...base.webServer, env: { PORT, PUBLIC_RATINGS: 'true' }, url: `http://localhost:${PORT}/api/health` },
})
