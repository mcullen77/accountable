// Each worker has its own ports and serves the built app. Each test has its own backend on a fresh copy of the sample data.
import { copyFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { test as base, expect, type Locator, type Page } from '@playwright/test'
import { portInUse, ROOT, startBackend, startFrontend, stop, waitForUrl } from '../scripts/processes.mjs'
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

  app: async ({ ports }, use, info) => {
    const database = info.outputPath('app.db')
    refuseRealDatabase(database)
    mkdirSync(path.dirname(database), { recursive: true })
    copyFileSync(process.env.ACCOUNTABLE_E2E_SAMPLE!, database)
    const url = `http://127.0.0.1:${ports.api}/api`
    const start = async () => {
      const backend = startBackend(ports.api, { env: { ACCOUNTABLE_DB: database, ACCOUNTABLE_TODAY: TODAY } })
      await waitForUrl(`${url}/meta`, backend)
      return backend
    }
    let backend = await start()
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
      restart: async () => {
        await stop(backend)
        backend = await start()
      },
      expectError: (message) => accepted.push(message),
    })
    await stop(backend)
  },

  // Every test fails on a console error, or a request to another host
  page: async ({ page, app: _app, ports }, use, info) => {
    const problems: string[] = []
    page.on('console', (message) => message.type() === 'error' && problems.push(`${message.text()} ${message.location().url}`))
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('request', (request) => {
      const { protocol, host } = new URL(request.url())
      if (protocol.startsWith('http') && host !== `127.0.0.1:${ports.web}`) problems.push(`Request to ${request.url()}`)
    })
    await use(page)
    // Leave first, so nothing is still loading when the backend stops
    await page.goto('about:blank')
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
