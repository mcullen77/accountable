import { expect, test } from 'vitest'

import { greeting } from './greeting'

test.each([
  [0, 'Good morning'],
  [11, 'Good morning'],
  [12, 'Good afternoon'],
  [17, 'Good afternoon'],
  [18, 'Good evening'],
])('at %i:59 it says "%s"', (hour, words) => {
  expect(greeting(new Date(2026, 11, 22, hour, 59))).toBe(words)
})
