import path from 'node:path'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The dev script and the end-to-end tests choose the ports. 127.0.0.1 keeps the app private to this computer.
const DEFAULT_WEB_PORT = 5173
const DEFAULT_API_PORT = 8000
const port = Number(process.env.ACCOUNTABLE_WEB_PORT || DEFAULT_WEB_PORT)
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT || DEFAULT_API_PORT)
// One bundle, because it is served from this computer
const MAX_BUNDLE_KB = 2000
const server = {
  host: '127.0.0.1',
  port,
  strictPort: true,
  proxy: { '/api': `http://127.0.0.1:${apiPort}` },
}

export default defineConfig({
  plugins: [react()],
  // The same as in tsconfig.json
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  server,
  preview: server,
  build: { chunkSizeWarningLimit: MAX_BUNDLE_KB },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
    // Not UTC, so a date that shifts by time zone is caught
    env: { TZ: 'America/Los_Angeles' },
  },
})
