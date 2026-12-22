// npm test: runs every suite and fails if any fails.
// A leftover test.only also fails, because it would skip the other tests.
// pytest, Vitest and the frontend build run at the same time, then Playwright tests the build.
import path from 'node:path'
import { hasUv, installMissing, ROOT, start } from './processes.mjs'

const modules = (...parts) => path.join(ROOT, 'node_modules', ...parts)
const frontend = { cwd: path.join(ROOT, 'frontend') }

/** Run commands one after the other, stopping at the first failure. Show their output together at the end. */
async function run(name, commands) {
  const began = Date.now()
  let output = ''
  let passed = true
  for (const [command, args, options] of commands) {
    const child = start(command, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] })
    child.stdout.on('data', (data) => (output += data))
    child.stderr.on('data', (data) => (output += data))
    const { code, error } = await child.finished
    if (error) output += error.message
    if (code !== 0) {
      passed = false
      break
    }
  }
  const seconds = ((Date.now() - began) / 1000).toFixed(1)
  console.log(`\n--- ${name}: ${passed ? 'passed' : 'FAILED'} in ${seconds}s ---\n${output.trim()}`)
  return { name, passed }
}

if (!hasUv()) {
  console.error('The tests need uv. See https://docs.astral.sh/uv/getting-started/installation/')
  process.exit(1)
}
installMissing()

const node = process.execPath
const results = await Promise.all([
  run('Backend (pytest)', [['uv', ['run', '--frozen', '--no-sync', 'pytest']]]),
  run('Frontend (Vitest)', [[node, [modules('vitest', 'vitest.mjs'), 'run', '--allowOnly=false'], frontend]]),
  run('Frontend build', [
    [node, [modules('typescript', 'bin', 'tsc'), '--noEmit'], frontend],
    [node, [modules('vite', 'bin', 'vite.js'), 'build'], frontend],
  ]),
])

console.log('\n--- End to end (Playwright) ---')
if (results[2].passed) {
  const child = start(node, [modules('@playwright', 'test', 'cli.js'), 'test', '--forbid-only'])
  const { code } = await child.finished
  results.push({ name: 'End to end (Playwright)', passed: code === 0 })
} else {
  console.log('Not run, because the frontend build failed.')
  results.push({ name: 'End to end (Playwright), not run', passed: false })
}

console.log('\nSummary')
for (const { name, passed } of results) console.log(`  ${passed ? 'passed' : 'FAILED'}  ${name}`)
process.exit(results.every(({ passed }) => passed) ? 0 : 1)
