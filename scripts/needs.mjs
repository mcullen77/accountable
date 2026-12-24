// The programs the checks need that npm and uv don't install, and how to get them.
import { hasGitleaks, hasUv } from './install.mjs'

export const UV = {
  isThere: hasUv,
  message: 'The checks need uv. See https://docs.astral.sh/uv/getting-started/installation/',
}
export const GITLEAKS = {
  isThere: hasGitleaks,
  message:
    'The checks need gitleaks. On Windows: winget install -e --id Gitleaks.Gitleaks. On a Mac: brew install gitleaks. ' +
    'Otherwise see https://github.com/gitleaks/gitleaks#installing. Then open a new terminal.',
}

/** Say how to install each program that's missing. Answers true if they are all there. */
export function haveAll(needs) {
  const missing = needs.filter(({ isThere }) => !isThere())
  for (const { message } of missing) console.error(message)
  return missing.length === 0
}
