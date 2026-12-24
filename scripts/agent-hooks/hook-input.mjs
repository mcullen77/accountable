// What Claude Code tells a hook, and how a hook answers.
import { readFileSync } from 'node:fs'

const STDIN = 0
const BLOCK_EXIT_CODE = 2

/** The JSON that Claude Code sends on standard input. */
export const readHookInput = () => JSON.parse(readFileSync(STDIN, 'utf8'))

/** Block what the agent was about to do, and tell it why. */
export function block(reason) {
  console.error(reason)
  // Not process.exit(), which can cut off a long message
  process.exitCode = BLOCK_EXIT_CODE
}
