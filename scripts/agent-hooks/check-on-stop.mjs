// Claude Code Stop hook: runs npm run check:quick when the agent finishes a turn, and sends a failure back to it.
import { spawnSync } from 'node:child_process'

import { ROOT } from '../processes.mjs'
import { block, readHookInput } from './hook-input.mjs'

// Claude Code cuts a hook's message at 10,000 characters
const MOST_CHARACTERS = 9000
const SECTION_START = /\n(?=--- )/
const FAILED_SECTION = /^--- .*: FAILED in /

function quickCheck() {
  const { status, stdout, stderr } = spawnSync('npm run check:quick', {
    cwd: ROOT,
    shell: true,
    encoding: 'utf8',
    windowsHide: true,
  })
  return { passed: status === 0, output: `${stdout}\n${stderr}` }
}

/** Only the checks that failed, or everything if it stopped before running them. */
function failures(output) {
  const failed = output.split(SECTION_START).filter((section) => FAILED_SECTION.test(section))
  return (failed.length > 0 ? failed.join('\n') : output).slice(-MOST_CHARACTERS)
}

// True when the agent is already carrying on because of a Stop hook. Letting it stop now prevents an endless loop
const { stop_hook_active: alreadyBlocked } = readHookInput()

if (!alreadyBlocked) {
  const { passed, output } = quickCheck()
  if (!passed) block(`npm run check:quick failed. Fix the code, not the check.\n\n${failures(output)}`)
}
