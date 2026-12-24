// Shared helpers for starting, watching and stopping processes on Mac, Linux and Windows.
// Uses only Node's built-in modules, because it runs before anything is installed.
import { spawn, spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { delay, LOCAL } from './network.mjs'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const VITE = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
const WINDOWS = process.platform === 'win32'
const STOP_TIMEOUT_MS = 3000

/** Start a process. On Mac and Linux it leads its own group, so its children can be stopped with it. */
export function start([command, ...args], options = {}) {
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
  const command = ['uv', 'run', '--frozen', '--no-sync', 'uvicorn', 'backend.main:app']
  command.push('--host', LOCAL, '--port', String(port), '--log-level', 'warning')
  return start(command, { ...options, env: { PYTHONUNBUFFERED: '1', ...options.env } })
}

/** Start Vite's development server, or with mode "preview" serve the built app. */
export function startFrontend({ web, api, mode = 'dev' }, options = {}) {
  // Vite allows one server per project unless told otherwise. The tests need several, and the ports are checked anyway.
  const command = mode === 'preview' ? ['preview', '--bypass-lock'] : ['--bypass-lock']
  return start([process.execPath, VITE, ...command], {
    cwd: path.join(ROOT, 'frontend'),
    ...options,
    env: { ACCOUNTABLE_WEB_PORT: String(web), ACCOUNTABLE_API_PORT: String(api), ...options.env },
  })
}

/** Stop a process and all its children, and wait until it has gone. */
export async function stop(child) {
  if (!child?.pid) return
  await (WINDOWS ? stopTree(child) : stopGroup(child))
  await child.finished
}

function stopTree(child) {
  if (child.exitCode !== null) return
  spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
}

/** The group can outlive its leader, so signal it even if the leader has gone. */
async function stopGroup(child) {
  signalGroup(child.pid, 'SIGTERM')
  const gone = await Promise.race([child.finished.then(() => true), delay(STOP_TIMEOUT_MS).then(() => false)])
  if (!gone) signalGroup(child.pid, 'SIGKILL')
}

function signalGroup(pid, signal) {
  try {
    process.kill(-pid, signal)
  } catch (error) {
    if (error.code !== 'ESRCH') throw error
  }
}
