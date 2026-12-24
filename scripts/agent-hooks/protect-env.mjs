// Claude Code PreToolUse hook: blocks edits to .env.
// It can't tell which shell commands only read, so it blocks every one that names .env.
import path from 'node:path'

import { block, readHookInput } from './hook-input.mjs'

// Windows ignores dots and spaces at the end of a name, and the case
const ENV_FILE = /^\.env[. ]*$/i
// Leaves alone names that only contain it, such as process.env, .env.example and .envrc
const ENV_IN_COMMAND = /(?<![\w-])\.env(?!\.?[\w-])/i

const editsEnv = ({ file_path, notebook_path }) => ENV_FILE.test(path.basename(file_path ?? notebook_path ?? ''))
const namesEnv = ({ command }) => ENV_IN_COMMAND.test(command ?? '')

const { tool_input: toolInput } = readHookInput()

if (editsEnv(toolInput)) {
  block("Blocked: .env holds the user's own keys, so the agent must not edit it. Ask the user to make the change.")
} else if (namesEnv(toolInput)) {
  block('Blocked: this command names .env, which the agent must not edit. Ask the user to make the change.')
}
