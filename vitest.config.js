import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['server/tests/**/*.test.js', 'client/src/**/*.test.js'],
    globalSetup: 'server/tests/globalSetup.js',
    // Each worker prepares a database of its own, so more of them is slower.
    maxWorkers: 5,
  },
})
