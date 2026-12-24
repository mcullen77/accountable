import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { portInUse } from '../scripts/network.mjs'
import { ROOT } from '../scripts/processes.mjs'
import { expect, openSection, test, TODAY } from './fixtures'

const WINDOWS = process.platform === 'win32'
// Away from the ones the other tests use
const PORTS = { api: 8190, web: 5290 }
const START_TIMEOUT = { timeout: 40_000 }
const FIRST_PAGE_TIMEOUT = { timeout: 20_000 }

test('S1: npm run dev starts the app, and Ctrl+C leaves nothing running', async ({ browser }, info) => {
  const { api, web } = PORTS
  const log = info.outputPath('dev.log')
  const npm = WINDOWS ? ['cmd', '/c', 'npm run dev'] : ['npm', 'run', 'dev']
  const console = path.join(ROOT, 'e2e', 'console.py')
  const terminal: ChildProcess = spawn('uv', ['run', '--frozen', '--no-sync', 'python', console, log, ...npm], {
    cwd: ROOT,
    stdio: ['pipe', 'ignore', 'inherit'],
    env: {
      ...process.env,
      ACCOUNTABLE_API_PORT: String(api),
      ACCOUNTABLE_WEB_PORT: String(web),
      ACCOUNTABLE_DB: info.outputPath('dev.db'),
      ACCOUNTABLE_TODAY: TODAY,
    },
  })
  const ended = new Promise<void>((resolve) => terminal.once('exit', () => resolve()))
  try {
    await expect
      .poll(() => (existsSync(log) ? readFileSync(log, 'utf8') : ''), START_TIMEOUT)
      .toContain(`http://localhost:${web}`)
    const page = await browser.newPage()
    await page.goto(`http://localhost:${web}/`)
    await expect(page.getByText('Revenue won by month').first()).toBeVisible(FIRST_PAGE_TIMEOUT)
    await page.close()
  } finally {
    terminal.stdin!.write('\n')
    await ended
  }
  await expect.poll(() => portInUse(api)).toBe(false)
  await expect.poll(() => portInUse(web)).toBe(false)
})

test('S5: npm run seed restores the sample data while the app is running, and keeps a backup', async ({
  page,
  app,
}) => {
  await app.delete('/organizations/1')
  await page.goto('/organizations')
  await expect(page.getByText('1-24 of 24')).toBeVisible()
  const seed = (args: string, input: string) =>
    spawnSync(`npm run seed ${args}`, {
      cwd: ROOT,
      shell: true,
      input,
      encoding: 'utf8',
      env: { ...process.env, ACCOUNTABLE_DB: app.database, ACCOUNTABLE_TODAY: TODAY },
    })
  const refused = seed('', 'n\n')
  expect(refused.stdout).toContain('This replaces all data with the sample data.')
  expect(refused.stdout).toContain('Nothing was changed.')
  expect(await app.get('/organizations')).toHaveLength(24)

  const accepted = seed('-- --yes', '')
  expect(accepted.stderr + accepted.stdout).toContain('The sample data is back.')
  expect(accepted.status).toBe(0)
  await openSection(page, 'Contacts')
  await openSection(page, 'Organizations')
  await expect(page.getByText('1-25 of 25')).toBeVisible()
  expect(readdirSync(path.join(path.dirname(app.database), 'backups'))).toHaveLength(1)
})
