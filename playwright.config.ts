import { availableParallelism } from 'node:os'

import { defineConfig } from '@playwright/test'

// Each one runs a backend, a web server and a browser
const MOST_WORKERS = 4

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  globalSetup: './e2e/setup.ts',
  fullyParallel: true,
  workers: Math.max(1, Math.min(MOST_WORKERS, Math.floor(availableParallelism() / 2))),
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
})
