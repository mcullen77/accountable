// npm test: runs every suite and fails if any fails.
// A leftover test.only also fails, because it would skip the other tests.
// pytest, Vitest and the frontend build run at the same time, then Playwright tests the build.
import path from 'node:path'

import { hasUv, installMissing } from './install.mjs'
import { ROOT, start } from './processes.mjs'

const MS_PER_SECOND = 1000
const PLAYWRIGHT = 'End to end (Playwright)'

/** One of the installed packages' programs, run with Node. */
const program = (...parts) => [process.execPath, path.join(ROOT, 'node_modules', ...parts)]

const FRONTEND = { cwd: path.join(ROOT, 'frontend') }
const UNIT_TESTS = [
  { name: 'Backend (pytest)', commands: [{ command: ['uv', 'run', '--frozen', '--no-sync', 'pytest'] }] },
  {
    name: 'Frontend (Vitest)',
    commands: [{ command: [...program('vitest', 'vitest.mjs'), 'run', '--allowOnly=false'], options: FRONTEND }],
  },
]
const BUILD = {
  name: 'Frontend build',
  commands: [
    { command: [...program('typescript', 'bin', 'tsc'), '--noEmit'], options: FRONTEND },
    { command: [...program('vite', 'bin', 'vite.js'), 'build'], options: FRONTEND },
  ],
}

async function main() {
  if (!hasUv()) {
    console.error('The tests need uv. See https://docs.astral.sh/uv/getting-started/installation/')
    return false
  }
  installMissing()
  const [build, ...units] = await Promise.all([BUILD, ...UNIT_TESTS].map(runSuite))
  const endToEnd = await runPlaywright(build.passed)
  const results = [...units, build, endToEnd]
  summarize(results)
  return results.every(({ passed }) => passed)
}

/** Run a suite's commands one after the other, stopping at the first failure. Show their output together at the end. */
async function runSuite({ name, commands }) {
  const began = Date.now()
  let output = ''
  let passed = true
  for (const command of commands) {
    const result = await runQuietly(command)
    output += result.output
    passed = result.passed
    if (!passed) break
  }
  const seconds = ((Date.now() - began) / MS_PER_SECOND).toFixed(1)
  console.log(`\n--- ${name}: ${passed ? 'passed' : 'FAILED'} in ${seconds}s ---\n${output.trim()}`)
  return { name, passed }
}

/** Run a command, keeping what it prints. */
async function runQuietly({ command, options }) {
  let output = ''
  const child = start(command, { ...options, stdio: ['ignore', 'pipe', 'pipe'] })
  child.stdout.on('data', (data) => (output += data))
  child.stderr.on('data', (data) => (output += data))
  const { code, error } = await child.finished
  if (error) output += error.message
  return { output, passed: code === 0 }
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

function summarize(results) {
  console.log('\nSummary')
  for (const { name, passed } of results) console.log(`  ${passed ? 'passed' : 'FAILED'}  ${name}`)
}

process.exit((await main()) ? 0 : 1)
