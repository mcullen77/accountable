// Shared helpers for starting, watching and stopping processes on Mac, Linux and Windows.
// Uses only Node's built-in modules, because it runs before anything is installed.
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const VITE = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
const WINDOWS = process.platform === 'win32'

/** Start a process. On Mac and Linux it leads its own group, so its children can be stopped with it. */
export function start(command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: ROOT,
    stdio: 'inherit',
    detached: !WINDOWS,
    windowsHide: true,
    ...options,
    env: { ...process.env, ...options.env },
  })
  child.finished = new Promise((resolve) => {
    child.once('error', (error) => resolve({ code: 1, error }))
    child.once('exit', (code, signal) => resolve({ code: code ?? 1, signal }))
  })
  return child
}

export function startBackend(port, options = {}) {
  const args = ['run', '--frozen', '--no-sync', 'uvicorn', 'backend.main:app']
  args.push('--host', '127.0.0.1', '--port', String(port), '--log-level', 'warning')
  return start('uv', args, { ...options, env: { PYTHONUNBUFFERED: '1', ...options.env } })
}

/** Start Vite's development server, or with mode "preview" serve the built app. */
export function startFrontend(webPort, apiPort, mode = 'dev', options = {}) {
  // Vite allows one server per project unless told otherwise. The tests need several, and the ports are checked anyway.
  const args = mode === 'preview' ? [VITE, 'preview', '--bypass-lock'] : [VITE, '--bypass-lock']
  return start(process.execPath, args, {
    cwd: path.join(ROOT, 'frontend'),
    ...options,
    env: { ACCOUNTABLE_WEB_PORT: String(webPort), ACCOUNTABLE_API_PORT: String(apiPort), ...options.env },
  })
}

/** Stop a process and all its children, and wait until it has gone. */
export async function stop(child) {
  if (!child?.pid) return
  if (WINDOWS) {
    if (child.exitCode === null) {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
    }
  } else {
    // The group can outlive its leader, so signal it even if the leader has gone.
    signalGroup(child.pid, 'SIGTERM')
    const gone = await Promise.race([child.finished.then(() => true), delay(3000).then(() => false)])
    if (!gone) signalGroup(child.pid, 'SIGKILL')
  }
  await child.finished
}

function signalGroup(pid, signal) {
  try {
    process.kill(-pid, signal)
  } catch (error) {
    if (error.code !== 'ESRCH') throw error
  }
}

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Wait until a URL answers with success. Fails if the process ends first or time runs out. */
export async function waitForUrl(url, child, timeout = 60_000) {
  const deadline = Date.now() + timeout
  let ended = false
  child?.finished.then(() => (ended = true))
  while (Date.now() < deadline) {
    if (ended) throw new Error(`The server for ${url} stopped before it was ready.`)
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) })
      if (response.ok) return
    } catch {
      // Not listening yet
    }
    await delay(100)
  }
  throw new Error(`${url} did not answer within ${timeout / 1000} seconds.`)
}

const answers = (port, host) =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host })
    const finish = (result) => {
      socket.destroy()
      resolve(result)
    }
    socket.setTimeout(1000, () => finish(false))
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
  })

/** True if something is already listening on the port, on IPv4 or IPv6. */
export async function portInUse(port) {
  const found = await Promise.all([answers(port, '127.0.0.1'), answers(port, '::1')])
  return found.includes(true)
}

export function hasUv() {
  return spawnSync('uv', ['--version'], { stdio: 'ignore', windowsHide: true }).status === 0
}

/** Run npm through Node, because npm is a .cmd file on Windows. */
function npmCommand() {
  const nodeFolder = path.dirname(process.execPath)
  const places = [
    process.env.npm_execpath,
    path.join(nodeFolder, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    path.join(nodeFolder, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ]
  const cli = places.find((place) => place?.endsWith('.js') && existsSync(place))
  return cli ? [process.execPath, cli] : ['npm']
}

const lockHash = () =>
  createHash('sha256').update(readFileSync(path.join(ROOT, 'package-lock.json'))).digest('hex')

/** Install the npm packages if the lock file has changed since the last install, and the Python ones. */
export function installMissing() {
  const stamp = path.join(ROOT, 'node_modules', '.accountable-lock')
  if (!existsSync(stamp) || readFileSync(stamp, 'utf8') !== lockHash()) {
    console.log('Installing the npm packages. This takes a minute the first time.')
    const [command, ...args] = npmCommand()
    const result = spawnSync(command, [...args, 'install', '--no-audit', '--no-fund'], { cwd: ROOT, stdio: 'inherit' })
    if (result.status !== 0) throw new Error('npm install failed. The messages above say why.')
    writeFileSync(stamp, lockHash())
  }
  const sync = spawnSync('uv', ['sync', '--frozen', '--quiet'], { cwd: ROOT, stdio: 'inherit' })
  if (sync.status !== 0) throw new Error('uv sync failed. The messages above say why.')
}
