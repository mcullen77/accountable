// Shared helpers for ports and addresses on this computer.
import net from 'node:net'

// Keeps the app private to this computer
export const LOCAL = '127.0.0.1'

const START_TIMEOUT_MS = 60_000
const ANSWER_TIMEOUT_MS = 2000
const CONNECT_TIMEOUT_MS = 1000
const POLL_MS = 100

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Wait until a URL answers with success. Fails if the process ends first or time runs out. */
export async function waitForUrl(url, child) {
  const deadline = Date.now() + START_TIMEOUT_MS
  let ended = false
  child?.finished.then(() => (ended = true))
  while (Date.now() < deadline) {
    if (ended) throw new Error(`The server for ${url} stopped before it was ready.`)
    if (await answersWell(url)) return
    await delay(POLL_MS)
  }
  throw new Error(`${url} did not answer within ${START_TIMEOUT_MS / 1000} seconds.`)
}

async function answersWell(url) {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(ANSWER_TIMEOUT_MS) })).ok
  } catch {
    // Not listening yet
    return false
  }
}

/** True if something is already listening on the port, on IPv4 or IPv6. */
export async function portInUse(port) {
  const found = await Promise.all([isListening(port, LOCAL), isListening(port, '::1')])
  return found.includes(true)
}

const isListening = (port, host) =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host })
    const finish = (result) => {
      socket.destroy()
      resolve(result)
    }
    socket.setTimeout(CONNECT_TIMEOUT_MS, () => finish(false))
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
  })
