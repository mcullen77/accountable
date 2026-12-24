// Runs checks and tests, and shows how each one went.
import path from 'node:path'

import { ROOT, start } from './processes.mjs'

const MS_PER_SECOND = 1000
const GITLEAKS_OPTIONS = ['--no-banner', '--no-color', '--redact', '--verbose']

/** One of the installed packages' programs, run with Node. */
export const program = (...parts) => [process.execPath, path.join(ROOT, 'node_modules', ...parts)]

/** A program from the Python packages. */
export const python = (...parts) => ['uv', 'run', '--frozen', '--no-sync', ...parts]

/** A gitleaks scan that shows what it finds, with the secret itself hidden. */
export const gitleaks = (scan, ...options) => ['gitleaks', scan, ...GITLEAKS_OPTIONS, ...options]

/** Type check the TypeScript in a folder. The package called typescript is version 6, which only ESLint uses. */
export const typeCheck = (folder) => ({
  command: [...program('@typescript', 'native', 'bin', 'tsc'), '--noEmit', '--project', folder],
})

/** Run a suite's commands one after the other, stopping at the first failure. Show their output together at the end. */
export async function runSuite({ name, commands }) {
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

/** List every result. Answers true if all of them passed. */
export function summarize(results) {
  console.log('\nSummary')
  for (const { name, passed } of results) console.log(`  ${passed ? 'passed' : 'FAILED'}  ${name}`)
  return results.every(({ passed }) => passed)
}
