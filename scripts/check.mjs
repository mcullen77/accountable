// npm run check: formatting, lint, types and secrets, then every test. Fails if any fails, but runs them all.
// With --quick (npm run check:quick) it leaves out the end-to-end tests.
import { installMissing } from './install.mjs'
import { GITLEAKS, haveAll, UV } from './needs.mjs'
import { runTests } from './run-tests.mjs'
import { gitleaks, program, python, runSuite, summarize, typeCheck } from './suites.mjs'

const STATIC_CHECKS = [
  {
    name: 'Format (Prettier)',
    commands: [{ command: [...program('prettier', 'bin', 'prettier.cjs'), '--check', '.'] }],
  },
  { name: 'Format (ruff)', commands: [{ command: python('ruff', 'format', '--check') }] },
  {
    name: 'Lint (ESLint)',
    commands: [{ command: [...program('eslint', 'bin', 'eslint.js'), '--max-warnings', '0', '.'] }],
  },
  { name: 'Lint (ruff)', commands: [{ command: python('ruff', 'check') }] },
  { name: 'Types (tsc, frontend)', commands: [typeCheck('frontend')] },
  { name: 'Types (tsc, end-to-end tests)', commands: [typeCheck('e2e')] },
  { name: 'Types (ty)', commands: [{ command: python('ty', 'check') }] },
  {
    name: 'Secrets in the git history (gitleaks)',
    commands: [{ command: gitleaks('git', '.') }],
  },
  {
    name: 'Secrets in the files (gitleaks)',
    commands: [{ command: gitleaks('dir', '--config', 'gitleaks-folder.toml', '.') }],
  },
]

async function main() {
  if (!haveAll([UV, GITLEAKS])) return false
  installMissing()
  const checks = await Promise.all(STATIC_CHECKS.map(runSuite))
  const tests = await runTests({ endToEnd: !process.argv.includes('--quick') })
  return summarize([...checks, ...tests])
}

process.exit((await main()) ? 0 : 1)
