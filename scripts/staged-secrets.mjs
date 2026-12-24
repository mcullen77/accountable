// Scans the staged changes for secrets. Part of the pre-commit hook in lefthook.yml.
import { GITLEAKS, haveAll } from './needs.mjs'
import { start } from './processes.mjs'
import { gitleaks } from './suites.mjs'

async function main() {
  if (!haveAll([GITLEAKS])) return false
  const { code } = await start(gitleaks('git', '--staged')).finished
  return code === 0
}

process.exit((await main()) ? 0 : 1)
