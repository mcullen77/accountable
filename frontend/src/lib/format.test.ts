import { describe, expect, test } from 'vitest'

import {
  addDays,
  dateTime,
  daysBetween,
  money,
  monthAndYear,
  monthName,
  type Noun,
  plural,
  shortDate,
  shortMoney,
} from './format'

describe('L5: money', () => {
  test.each([
    [4_820_000, '$48,200'],
    [0, '$0'],
    [337_450, '$3,375'],
    [100_000_000_000, '$1,000,000,000'],
  ])('%i cents in full is %s', (cents, text) => expect(money(cents)).toBe(text))

  test.each([
    [4_820_000, '$48.2k'],
    [120_000_000, '$1.2M'],
    [0, '$0'],
    [99_900, '$999'],
    [99_960, '$1k'],
    [100_000, '$1k'],
    [4_800_000, '$48k'],
    [99_994_900, '$999.9k'],
    [99_995_000, '$1M'],
    [100_000_000, '$1M'],
    [99_994_999_900, '$999.9M'],
    [100_000_000_000, '$1B'],
  ])('%i cents in short is %s', (cents, text) => expect(shortMoney(cents)).toBe(text))
})

describe('L5: dates', () => {
  // vite.config.ts sets a time zone behind UTC, where new Date('2026-12-22') is the 21st
  test('the test runs behind UTC', () => expect(new Date('2026-12-22').getDate()).toBe(21))
  test.each([
    ['2026-12-22', '22 Dec 2026'],
    ['2026-01-01', '1 Jan 2026'],
  ])('%s is %s, whatever the time zone', (iso, text) => expect(shortDate(iso)).toBe(text))

  test.each([
    ['2026-12-22T14:05:00', '22 Dec 2026, 14:05'],
    ['2026-12-22T00:00:00', '22 Dec 2026, 00:00'],
  ])('%s is %s, whatever the time zone', (iso, text) => expect(dateTime(iso)).toBe(text))

  test('months', () => {
    expect([monthName('2026-01', true), monthName('2026-12'), monthAndYear('2026-02')]).toEqual([
      'Jan 26',
      'Dec',
      'Feb 2026',
    ])
  })

  test.each([
    ['2026-12-19', '2026-12-22', 3],
    ['2026-03-07', '2026-03-09', 2], // The clocks change between them
    ['2026-12-22', '2027-01-21', 30],
    ['2028-02-28', '2028-02-29', 1],
  ])('from %s to %s is %i days', (from, to, days) => {
    expect(daysBetween(from, to)).toBe(days)
    expect(addDays(from, days)).toBe(to)
  })
})

test.each<[number, Noun, string]>([
  [1, 'deal', '1 deal'],
  [0, 'deal', '0 deals'],
  [1200, 'deal', '1,200 deals'],
  [1, ['activity', 'activities'], '1 activity'],
  [2, ['activity', 'activities'], '2 activities'],
])('%i of %s is "%s"', (count, noun, text) => expect(plural(count, noun)).toBe(text))
