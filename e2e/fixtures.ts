// Each worker has its own ports, backend and database, and serves the built app.
// Starting a backend is slow, so a worker's tests share one. The sample data is restored before each test.
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import { test as base, expect, type Locator, type Page, type Request } from '@playwright/test'
import { delay, portInUse, ROOT, startBackend, startFrontend, stop, waitForUrl } from '../scripts/processes.mjs'
import { TODAY } from './setup'

export { expect, TODAY }

type Json = any

export interface App {
  database: string
  /** Read from the API directly, to check the screens against it */
  get: (path: string) => Promise<Json>
  send: (method: string, path: string, body?: unknown) => Promise<Json>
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

interface WorkerFixtures {
  ports: { api: number; web: number }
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

export const test = base.extend<{ app: App }, WorkerFixtures>({
  ports: [
    async ({}, use, worker) => {
      const ports = { api: 8100 + worker.parallelIndex, web: 5200 + worker.parallelIndex }
      for (const port of Object.values(ports)) {
        if (await portInUse(port)) throw new Error(`The tests need port ${port}, which is in use.`)
      }
      const web = startFrontend(ports.web, ports.api, 'preview', { stdio: 'ignore' })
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
    const send = async (method: string, route: string, body?: unknown) => {
      const response = await fetch(url + route, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      if (!response.ok) throw new Error(`${method} ${route}: ${response.status} ${await response.text()}`)
      return response.status === 204 ? null : response.json()
    }
    const accepted: RegExp[] = []
    allowed.set(info.testId, accepted)
    await use({
      database,
      get: (route) => send('GET', route),
      send,
      restart,
      expectError: (message) => accepted.push(message),
    })
    // The next test replaces the data, so keep a failed test's copy with its trace
    if (info.status !== info.expectedStatus) copyFileSync(database, info.outputPath('app.db'))
  },

  // Every test fails on a console error, or a request to another host
  page: async ({ page, app, ports }, use, info) => {
    const problems: string[] = []
    const saving = new Set<Request>()
    page.on('request', (request) => request.method() !== 'GET' && saving.add(request))
    page.on('requestfinished', (request) => saving.delete(request))
    page.on('requestfailed', (request) => saving.delete(request))
    page.on('console', (message) => message.type() === 'error' && problems.push(`${message.text()} ${message.location().url}`))
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('request', (request) => {
      const { protocol, host } = new URL(request.url())
      if (protocol.startsWith('http') && host !== `127.0.0.1:${ports.web}`) problems.push(`Request to ${request.url()}`)
    })
    await use(page)
    // A save still running could change the next test's data. Let it finish, or stop the backend to end it.
    const deadline = Date.now() + 2000
    while (saving.size && Date.now() < deadline) await delay(20)
    const unfinished = saving.size > 0
    await page.goto('about:blank')
    if (unfinished) await app.restart()
    const accepted = allowed.get(info.testId) ?? []
    expect(problems.filter((problem) => !accepted.some((pattern) => pattern.test(problem)))).toEqual([])
  },
})

const allowed = new Map<string, RegExp[]>()

export const dialog = (page: Page) => page.getByRole('dialog')

/** Choose from a searchable select. */
export async function choose(page: Page, label: string, name: string) {
  await dialog(page).getByRole('combobox', { name: label }).click()
  await page.getByPlaceholder('Type to search').fill(name)
  await page.getByRole('option', { name, exact: true }).click()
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
  await page.getByRole('navigation').getByRole('link', { name: new RegExp(`^${name}`) }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
}

/** One of a record's details, by its name. */
export const detail = (page: Page, name: string) =>
  page.locator('dl > div').filter({ has: page.locator('dt', { hasText: new RegExp(`^${name}$`) }) }).locator('dd')

export const timeline = (page: Page) => page.getByRole('region', { name: 'Timeline' }).getByRole('listitem')
