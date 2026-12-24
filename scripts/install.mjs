// Installs what's missing. Uses only Node's built-in modules, because it runs before anything is installed.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { ROOT } from './processes.mjs'

// Holds the hash of the lock file at the last install
const STAMP = path.join(ROOT, 'node_modules', '.accountable-lock')

const runs = (command, option) => spawnSync(command, [option], { stdio: 'ignore', windowsHide: true }).status === 0

export const hasUv = () => runs('uv', '--version')
export const hasGitleaks = () => runs('gitleaks', 'version')

/** Install the npm packages if the lock file has changed since the last install, and the Python ones. */
export function installMissing() {
  if (!npmIsUpToDate()) installNpmPackages()
  installPythonPackages()
}

const npmIsUpToDate = () => existsSync(STAMP) && readFileSync(STAMP, 'utf8') === lockHash()

function installNpmPackages() {
  console.log('Installing the npm packages. This takes a minute the first time.')
  run([...npmCommand(), 'install', '--no-audit', '--no-fund'], 'npm install')
  writeFileSync(STAMP, lockHash())
}

const installPythonPackages = () => run(['uv', 'sync', '--frozen', '--quiet'], 'uv sync')

function run([command, ...args], name) {
  const { status } = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit' })
  if (status !== 0) throw new Error(`${name} failed. The messages above say why.`)
}

const lockHash = () =>
  createHash('sha256')
    .update(readFileSync(path.join(ROOT, 'package-lock.json')))
    .digest('hex')

/** Run npm through Node, because npm is a .cmd file on Windows. */
function npmCommand() {
  const nodeFolder = path.dirname(process.execPath)
  const places = [
    process.env.npm_execpath,
    path.join(nodeFolder, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    path.join(nodeFolder, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ]
  const cli = places.find((place) => place?.endsWith('.js') && existsSync(place))
  return cli ? [process.execPath, cli] : ['npm']
}
