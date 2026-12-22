// npm run dev: install what's missing, start the backend and the frontend, and stop both on Ctrl+C.
import { hasUv, installMissing, portInUse, startBackend, startFrontend, stop, waitForUrl } from './processes.mjs'

const API_PORT = Number(process.env.ACCOUNTABLE_API_PORT || 8000)
const WEB_PORT = Number(process.env.ACCOUNTABLE_WEB_PORT || 5173)
const servers = []
let stopping = false

async function shutDown(code) {
  if (stopping) return
  stopping = true
  await Promise.all(servers.map(stop))
  process.exit(code)
}

async function main() {
  if (Number(process.versions.node.split('.')[0]) < 24) {
    throw new Error(`Accountable needs Node 24 or later. This is Node ${process.versions.node}. Get it from https://nodejs.org`)
  }
  if (!hasUv()) {
    throw new Error('Accountable needs uv, which is not installed. See https://docs.astral.sh/uv/getting-started/installation/')
  }
  for (const port of [API_PORT, WEB_PORT]) {
    if (await portInUse(port)) {
      throw new Error(`Port ${port} is already in use. Accountable may already be running. Stop the other program and try again.`)
    }
  }
  installMissing()
  if (stopping) return

  console.log('Starting Accountable...')
  const backend = startBackend(API_PORT)
  const frontend = startFrontend(WEB_PORT, API_PORT)
  servers.push(backend, frontend)
  await Promise.all([
    waitForUrl(`http://127.0.0.1:${API_PORT}/api/meta`, backend),
    waitForUrl(`http://127.0.0.1:${WEB_PORT}/`, frontend),
  ])
  console.log(`\nAccountable is running at http://localhost:${WEB_PORT}\nPress Ctrl+C to stop it.\n`)

  await Promise.race(servers.map((server) => server.finished))
  if (!stopping) throw new Error('One of the servers stopped unexpectedly. The messages above say why.')
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
  process.on(signal, () => shutDown(0))
}

main().catch((error) => {
  if (stopping) return
  console.error(`\n${error.message}`)
  shutDown(1)
})
