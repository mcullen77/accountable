// npm test: runs every suite and fails if any fails.
import { hasUv, installMissing } from './install.mjs'
import { runTests } from './run-tests.mjs'
import { summarize } from './suites.mjs'

async function main() {
  if (!hasUv()) {
    console.error('The tests need uv. See https://docs.astral.sh/uv/getting-started/installation/')
    return false
  }
  installMissing()
  return summarize(await runTests({ endToEnd: true }))
}

process.exit((await main()) ? 0 : 1)
