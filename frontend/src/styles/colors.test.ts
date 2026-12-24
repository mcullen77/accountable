import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { expect, test } from 'vitest'

const SOURCE = path.resolve(import.meta.dirname, '..')
const TOKENS = path.join('styles', 'tokens.css')

const COMMENT = /\/\*[\s\S]*?\*\//g
const TOKEN = /var\(--[\w-]+/g
const WRITTEN_AS_NUMBERS = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(/gi
const STYLE_VALUE = /[\w-]+:\s*([^;{}]+);/g
const CODE_VALUE = /(?:color|background|fill|stroke|border|outline|shadow)\w*\s*[:=]\s*\{?\s*(['"`])(.*?)\1/gi
// Words that are allowed where a colour goes, because they don't choose one
const NOT_A_COLOR = new Set(['currentcolor', 'transparent', 'inherit', 'initial', 'unset', 'revert', 'revert-layer'])

function isColorName(word: string) {
  if (NOT_A_COLOR.has(word.toLowerCase())) return false
  const { style } = document.createElement('i')
  style.color = word
  return style.color !== ''
}

/** Every colour written into a file, where a token should be. */
function colorsIn(file: string, text: string) {
  const code = text.replace(COMMENT, '').replace(TOKEN, '')
  const values = file.endsWith('.css')
    ? [...code.matchAll(STYLE_VALUE)].map(([, value]) => value)
    : [...code.matchAll(CODE_VALUE)].map(([, , value]) => value)
  const names = values.flatMap((value) => value.match(/[a-z][\w-]*/gi) ?? []).filter(isColorName)
  return [...(code.match(WRITTEN_AS_NUMBERS) ?? []), ...names]
}

test.each([
  { file: 'a.css', text: '.a { color: #fff; }', found: ['#fff'] },
  { file: 'a.css', text: '.a { box-shadow: 0 1px 2px rgb(7 59 76 / 5%); }', found: ['rgb('] },
  { file: 'a.css', text: '.a { background: hsl(0 0% 0%); }', found: ['hsl('] },
  { file: 'a.css', text: '.a { border: 1px solid white; }', found: ['white'] },
  { file: 'a.css', text: '.red { color: var(--green); white-space: nowrap; }', found: [] },
  { file: 'a.css', text: '.a { outline-color: currentcolor; }', found: [] },
  { file: 'a.tsx', text: "const LOOK = { background: '#073b4c' }", found: ['#073b4c'] },
  { file: 'a.tsx', text: '<rect fill="black" />', found: ['black'] },
  { file: 'a.tsx', text: '<Area fill="url(#revenue-fill)" stroke={\'var(--green)\'} />', found: [] },
])('in $file, "$text" sets $found', ({ file, text, found }) => {
  expect(colorsIn(file, text)).toEqual(found)
})

test('only tokens.css sets a colour', () => {
  const files = globSync('**/*.{css,ts,tsx}', { cwd: SOURCE }).filter(
    (file) => file !== TOKENS && !/\.test\.tsx?$/.test(file),
  )
  expect(files).toContain(path.join('styles', 'base.css'))
  const found = files.flatMap((file) =>
    colorsIn(file, readFileSync(path.join(SOURCE, file), 'utf8')).map((color) => `${file}: ${color}`),
  )
  expect(found).toEqual([])
})
