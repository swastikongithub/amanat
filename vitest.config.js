import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['server/tests/**/*.test.js', 'client/src/**/*.test.js'],
    globalSetup: 'server/tests/globalSetup.js',
    maxWorkers: 8,
  },
})
