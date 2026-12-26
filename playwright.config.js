import { defineConfig } from '@playwright/test'

// The test browser lives inside node_modules, not in a shared folder.
process.env.PLAYWRIGHT_BROWSERS_PATH = '0'
const PORT = process.env.E2E_PORT ?? '5199'

// Most tests are about people who have been here before: no tour stands on Find a PG. tour.spec.js begins without this.
export const beenHere = (port) => ({ cookies: [], origins: [{ origin: `http://localhost:${port}`, localStorage: [{ name: 'amanat.toured', value: 'true' }] }] })

export default defineConfig({
  testDir: 'e2e',
  // These need ratings switched on: playwright.ratings.config.js runs them.
  testIgnore: 'ratings/**',
  outputDir: `test-results/${PORT}`,
  fullyParallel: true,
  workers: 8,
  timeout: 20_000,
  expect: { timeout: 5_000 },
  reporter: [['line']],
  use: { baseURL: `http://localhost:${PORT}`, viewport: { width: 1440, height: 900 }, trace: process.env.TRACE ? 'on' : 'off', screenshot: 'only-on-failure', storageState: beenHere(PORT) },
  webServer: {
    // Set E2E_BUILT to run several halves side by side on one build.
    command: process.env.E2E_BUILT ? 'node e2e/server.js' : 'npm run build && node e2e/server.js',
    // Ratings are off here, as on the live site, whatever this window has set for "npm run dev".
    // PARTS: this build has /parts, where the shared parts are tested.
    env: { PORT, PUBLIC_RATINGS: 'false', PARTS: 'true' },
    url: `http://localhost:${PORT}/api/health`,
    timeout: 60_000,
    reuseExistingServer: false,
    stdout: 'ignore',
  },
})
