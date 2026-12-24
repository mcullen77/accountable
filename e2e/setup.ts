import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { chromium } from '@playwright/test'

import { ROOT } from '../scripts/processes.mjs'

export const TODAY = '2026-12-22'

/** Check that Chrome is installed, and build the sample database that each test starts from a copy of. */
export default async function setup() {
  try {
    await (await chromium.launch({ channel: 'chrome' })).close()
  } catch (error) {
    throw new Error(
      `The end-to-end tests need Google Chrome. Install it from https://www.google.com/chrome\n${error}`,
      {
        cause: error,
      },
    )
  }
  const folder = mkdtempSync(path.join(tmpdir(), 'accountable-e2e-'))
  const template = path.join(folder, 'sample.db')
  const create = 'from backend import config, db; db.create_if_missing(config.database_path())'
  const made = spawnSync('uv', ['run', '--frozen', '--no-sync', 'python', '-c', create], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, ACCOUNTABLE_DB: template, ACCOUNTABLE_TODAY: TODAY },
  })
  if (made.status !== 0) throw new Error('The sample database for the tests could not be created.')
  process.env.ACCOUNTABLE_E2E_SAMPLE = template
  return () => rmSync(folder, { recursive: true, force: true })
}
