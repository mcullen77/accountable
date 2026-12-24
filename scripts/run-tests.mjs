// Every test suite. A leftover test.only also fails, because it would skip the other tests.
// pytest, Vitest and the frontend build run at the same time, then Playwright tests the build.
import path from 'node:path'

import { ROOT, start } from './processes.mjs'
import { program, python, runSuite, typeCheck } from './suites.mjs'

const PLAYWRIGHT = 'End to end (Playwright)'
const FRONTEND = { cwd: path.join(ROOT, 'frontend') }
// The least coverage allowed is in pyproject.toml and frontend/vite.config.ts
const UNIT_TESTS = [
  { name: 'Backend (pytest)', commands: [{ command: python('pytest', '--cov') }] },
  {
    name: 'Frontend (Vitest)',
    commands: [
      { command: [...program('vitest', 'vitest.mjs'), 'run', '--allowOnly=false', '--coverage'], options: FRONTEND },
    ],
  },
]
const BUILD = {
  name: 'Frontend build',
  commands: [typeCheck('frontend'), { command: [...program('vite', 'bin', 'vite.js'), 'build'], options: FRONTEND }],
}

export async function runTests({ endToEnd }) {
  const [build, ...units] = await Promise.all([BUILD, ...UNIT_TESTS].map(runSuite))
  const results = [...units, build]
  if (endToEnd) results.push(await runPlaywright(build.passed))
  return results
}

async function runPlaywright(isBuilt) {
  console.log(`\n--- ${PLAYWRIGHT} ---`)
  if (!isBuilt) {
    console.log('Not run, because the frontend build failed.')
    return { name: `${PLAYWRIGHT}, not run`, passed: false }
  }
  const { code } = await start([...program('@playwright', 'test', 'cli.js'), 'test', '--forbid-only']).finished
  return { name: PLAYWRIGHT, passed: code === 0 }
}
