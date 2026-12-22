import { describe, expect, test } from 'vitest'
import { addDays, dateTime, daysBetween, money, monthAndYear, monthName, plural, shortDate, shortMoney } from './format'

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
  test('no day shifts by time zone', () => {
    expect(shortDate('2026-12-22')).toBe('22 Dec 2026')
    expect(shortDate('2026-01-01')).toBe('1 Jan 2026')
    expect(dateTime('2026-12-22T14:05:00')).toBe('22 Dec 2026, 14:05')
    expect(dateTime('2026-12-22T00:00:00')).toBe('22 Dec 2026, 00:00')
  })
  test('months', () => {
    expect([monthName('2026-01', true), monthName('2026-12'), monthAndYear('2026-02')]).toEqual(['Jan 26', 'Dec', 'Feb 2026'])
  })
  test('days between and adding days, across a clock change and a leap day', () => {
    expect(daysBetween('2026-12-19', '2026-12-22')).toBe(3)
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2)
    expect(addDays('2026-12-22', 30)).toBe('2027-01-21')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })
})

test('plurals', () => expect([plural(1, 'deal'), plural(0, 'deal'), plural(1200, 'deal')]).toEqual(['1 deal', '0 deals', '1,200 deals']))
