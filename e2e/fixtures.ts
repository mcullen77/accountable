// Each worker has its own ports, backend and database, and serves the built app.
// Starting a backend is slow, so a worker's tests share one. The sample data is restored before each test.
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'

import { test as base, expect, type Locator, type Page, type Request } from '@playwright/test'

import { delay, portInUse, waitForUrl } from '../scripts/network.mjs'
import { ROOT, startBackend, startFrontend, stop } from '../scripts/processes.mjs'
import { TODAY } from './setup'

export { expect, TODAY }

// Each worker adds its own number to these
const FIRST_PORT = { api: 8100, web: 5200 }
const NO_CONTENT = 204
const SAVE_TIMEOUT_MS = 2000
const POLL_MS = 20

export interface App {
  database: string
  /** Read from the API directly, to check the screens against it */
  get: <Answer = unknown>(path: string) => Promise<Answer>
  post: <Answer = unknown>(path: string, body: unknown) => Promise<Answer>
  delete: (path: string) => Promise<void>
  /** Stop the backend and start it again on the same database */
  restart: () => Promise<void>
  /** Accept a console error the test causes on purpose */
  expectError: (message: RegExp) => void
}

export function refuseRealDatabase(database: string) {
  if (path.resolve(database) === path.join(ROOT, 'data', 'accountable.db')) {
    throw new Error("The tests must not use data/accountable.db, which holds the user's data.")
  }
}

interface Ports {
  api: number
  web: number
}

interface WorkerFixtures {
  firstPort: Ports
  ports: Ports
  backend: { database: string; url: string; restart: () => Promise<void> }
}

/** Replace everything in the database with the sample data. SQLite's own backup is safe while the backend is running. */
async function restoreSample(database: string) {
  refuseRealDatabase(database)
  const sample = new DatabaseSync(process.env.ACCOUNTABLE_E2E_SAMPLE!, { readOnly: true })
  try {
    await backup(sample, database)
  } finally {
    sample.close()
  }
  rmSync(path.join(path.dirname(database), 'backups'), { recursive: true, force: true })
}

/** Calls to the API that don't go through a page. */
function apiAt(url: string): Pick<App, 'get' | 'post' | 'delete'> {
  const send = async (route: string, { method = 'GET', body }: { method?: string; body?: unknown } = {}) => {
    const response = await fetch(url + route, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!response.ok) throw new Error(`${method} ${route}: ${response.status} ${await response.text()}`)
    return response.status === NO_CONTENT ? null : response.json()
  }
  return {
    get: (route) => send(route),
    post: (route, body) => send(route, { method: 'POST', body }),
    delete: (route) => send(route, { method: 'DELETE' }),
  }
}

/** Every console error, page error and request to another host, as they happen. */
function watchForProblems(page: Page, ownHost: string) {
  const problems: string[] = []
  page.on(
    'console',
    (message) => message.type() === 'error' && problems.push(`${message.text()} ${message.location().url}`),
  )
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('request', (request) => {
    const { protocol, host } = new URL(request.url())
    if (protocol.startsWith('http') && host !== ownHost) problems.push(`Request to ${request.url()}`)
  })
  return problems
}

/** The changes sent to the API that it hasn't answered yet. */
function watchSaves(page: Page) {
  const saving = new Set<Request>()
  page.on('request', (request) => request.method() !== 'GET' && saving.add(request))
  page.on('requestfinished', (request) => saving.delete(request))
  page.on('requestfailed', (request) => saving.delete(request))
  return saving
}

/** Wait for the saves to be answered. False if time runs out. */
async function allDone(saving: Set<Request>) {
  const deadline = Date.now() + SAVE_TIMEOUT_MS
  while (saving.size && Date.now() < deadline) await delay(POLL_MS)
  return saving.size === 0
}

export const test = base.extend<{ app: App }, WorkerFixtures>({
  firstPort: [FIRST_PORT, { scope: 'worker', option: true }],

  ports: [
    async ({ firstPort }, use, worker) => {
      const ports = { api: firstPort.api + worker.parallelIndex, web: firstPort.web + worker.parallelIndex }
      for (const port of Object.values(ports)) {
        if (await portInUse(port)) throw new Error(`The tests need port ${port}, which is in use.`)
      }
      const web = startFrontend({ ...ports, mode: 'preview' }, { stdio: 'ignore' })
      await waitForUrl(`http://127.0.0.1:${ports.web}/`, web)
      await use(ports)
      await stop(web)
    },
    { scope: 'worker' },
  ],

  baseURL: async ({ ports }, use) => use(`http://127.0.0.1:${ports.web}`),

  backend: [
    async ({ ports }, use, worker) => {
      const database = path.join(worker.project.outputDir, `backend-${worker.workerIndex}`, 'app.db')
      refuseRealDatabase(database)
      mkdirSync(path.dirname(database), { recursive: true })
      copyFileSync(process.env.ACCOUNTABLE_E2E_SAMPLE!, database)
      const url = `http://127.0.0.1:${ports.api}/api`
      const start = () => startBackend(ports.api, { env: { ACCOUNTABLE_DB: database, ACCOUNTABLE_TODAY: TODAY } })
      let backend = start()
      try {
        await waitForUrl(`${url}/meta`, backend)
        await use({
          database,
          url,
          restart: async () => {
            await stop(backend)
            backend = start()
            await waitForUrl(`${url}/meta`, backend)
          },
        })
      } finally {
        await stop(backend)
      }
    },
    { scope: 'worker' },
  ],

  app: async ({ backend }, use, info) => {
    const { database, url, restart } = backend
    await restoreSample(database)
    const accepted: RegExp[] = []
    allowed.set(info.testId, accepted)
    await use({
      database,
      ...apiAt(url),
      restart,
      expectError: (message) => accepted.push(message),
    })
    // The next test replaces the data, so keep a failed test's copy with its trace
    if (info.status !== info.expectedStatus) copyFileSync(database, info.outputPath('app.db'))
  },

  // Every test fails on a console error, or a request to another host
  page: async ({ page, app, ports }, use, info) => {
    const problems = watchForProblems(page, `127.0.0.1:${ports.web}`)
    const saving = watchSaves(page)
    await use(page)
    // A save still running could change the next test's data. Let it finish, or stop the backend to end it.
    const finished = await allDone(saving)
    await page.goto('about:blank')
    if (!finished) await app.restart()
    const accepted = allowed.get(info.testId) ?? []
    expect(problems.filter((problem) => !accepted.some((pattern) => pattern.test(problem)))).toEqual([])
  },
})

const allowed = new Map<string, RegExp[]>()

export const dialog = (page: Page) => page.getByRole('dialog')

/** Choose from searchable selects, given as the label of each and the name to choose. */
export async function choose(page: Page, choices: Record<string, string>) {
  for (const [label, name] of Object.entries(choices)) {
    await dialog(page).getByRole('combobox', { name: label }).click()
    await page.getByPlaceholder('Type to search').fill(name)
    await page.getByRole('option', { name, exact: true }).click()
  }
}

export async function save(page: Page, button: string) {
  await dialog(page).getByRole('button', { name: button }).click()
  await expect(dialog(page)).toHaveCount(0)
}

/** The text of a table's column, by its heading. */
export async function columnText(page: Page, heading: string) {
  const headings = await page.getByRole('columnheader').allInnerTexts()
  const index = headings.findIndex((text) => text.trim() === heading)
  return (await page.locator(`tbody tr td:nth-child(${index + 1})`).allInnerTexts()).map((text) => text.trim())
}

export const row = (page: Page, name: string): Locator =>
  page.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) })

export async function openSection(page: Page, name: string) {
  await page
    .getByRole('navigation')
    .getByRole('link', { name: new RegExp(`^${name}`) })
    .click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
}

/** One of a record's details, by its name. */
export const detail = (page: Page, name: string) =>
  page
    .locator('dl > div')
    .filter({ has: page.locator('dt', { hasText: new RegExp(`^${name}$`) }) })
    .locator('dd')

export const timeline = (page: Page) => page.getByRole('region', { name: 'Timeline' }).getByRole('listitem')
