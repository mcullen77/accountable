import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The dev script and the end-to-end tests choose the ports. 127.0.0.1 keeps the app private to this computer.
const port = Number(process.env.ACCOUNTABLE_WEB_PORT || 5173)
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT || 8000)
const server = {
  host: '127.0.0.1',
  port,
  strictPort: true,
  proxy: { '/api': `http://127.0.0.1:${apiPort}` },
}

export default defineConfig({
  plugins: [react()],
  server,
  preview: server,
  build: { chunkSizeWarningLimit: 2000 },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
    // Not UTC, so a date that shifts by time zone is caught
    env: { TZ: 'America/Los_Angeles' },
  },
})
