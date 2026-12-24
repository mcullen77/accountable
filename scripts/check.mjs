// npm run check: formatting, lint, types and secrets, then every test. Fails if any fails, but runs them all.
// With --quick (npm run check:quick) it leaves out the end-to-end tests.
import { hasGitleaks, hasUv, installMissing } from './install.mjs'
import { runTests } from './run-tests.mjs'
import { program, python, runSuite, summarize, typeCheck } from './suites.mjs'

const GITLEAKS_OPTIONS = ['--no-banner', '--no-color', '--redact', '--verbose']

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
    commands: [{ command: ['gitleaks', 'git', ...GITLEAKS_OPTIONS, '.'] }],
  },
  {
    name: 'Secrets in the files (gitleaks)',
    commands: [{ command: ['gitleaks', 'dir', ...GITLEAKS_OPTIONS, '--config', 'gitleaks-folder.toml', '.'] }],
  },
]

const NEEDS = [
  { isThere: hasUv, message: 'The checks need uv. See https://docs.astral.sh/uv/getting-started/installation/' },
  {
    isThere: hasGitleaks,
    message:
      'The checks need gitleaks. On Windows: winget install -e --id Gitleaks.Gitleaks. On a Mac: brew install gitleaks. ' +
      'Otherwise see https://github.com/gitleaks/gitleaks#installing. Then open a new terminal.',
  },
]

async function main() {
  const missing = NEEDS.filter(({ isThere }) => !isThere())
  for (const { message } of missing) console.error(message)
  if (missing.length > 0) return false
  installMissing()
  const checks = await Promise.all(STATIC_CHECKS.map(runSuite))
  const tests = await runTests({ endToEnd: !process.argv.includes('--quick') })
  return summarize([...checks, ...tests])
}

process.exit((await main()) ? 0 : 1)
