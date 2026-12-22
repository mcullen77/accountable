import { describe, expect, test } from 'vitest'
import { board, deal, META, TODAY } from '../test/data'
import { followUpState, isLate, moveOnBoard, STAGE_IDS } from './rules'

describe('P11: late deals', () => {
  test.each(STAGE_IDS)('%s', (stage) => {
    expect(isLate({ stage, close_date: '2026-12-21' }, TODAY)).toBe(stage !== 'won' && stage !== 'lost')
    expect(isLate({ stage, close_date: TODAY }, TODAY)).toBe(false)
    expect(isLate({ stage, close_date: '2026-12-23' }, TODAY)).toBe(false)
  })
})

test('A8: a follow-up is overdue before today and upcoming from today', () => {
  const state = (follow_up_date: string | null, done = false) => followUpState({ follow_up_date, done }, TODAY)
  expect([state('2026-12-21'), state(TODAY), state('2028-01-01')]).toEqual(['overdue', 'upcoming', 'upcoming'])
  expect([state('2026-12-21', true), state(null)]).toEqual(['done', 'none'])
})

describe('P9: the board after a move', () => {
  const start = board([
    deal(1, 'new', { value_cents: 10_000 }),
    deal(2, 'new', { value_cents: 20_000, probability: 50 }),
    deal(3, 'proposal', { value_cents: 30_000 }),
  ])
  const move = (id: number, stage: (typeof STAGE_IDS)[number], beforeId: number | null = null) =>
    moveOnBoard(start, { id, stage, beforeId }, META.stages)
  const ids = (result: typeof start, stage: string) =>
    result.columns.find((column) => column.stage === stage)!.deals.map(({ id }) => id)

  test('another column takes its usual probability, and the totals change', () => {
    const after = move(2, 'proposal', 3)
    expect(ids(after, 'proposal')).toEqual([2, 3])
    expect(after.columns[2]).toMatchObject({ count: 2, value_cents: 50_000, expected_cents: 20_000 })
    expect(after.columns[0]).toMatchObject({ count: 1, value_cents: 10_000, expected_cents: 1_000 })
    expect(after.totals).toEqual({ count: 3, value_cents: 60_000, expected_cents: 21_000 })
  })
  test('won leaves the open totals', () => {
    const after = move(3, 'won')
    expect(after.totals).toEqual({ count: 2, value_cents: 30_000, expected_cents: 11_000 })
    expect(after.columns[4]).toMatchObject({ count: 1, expected_cents: 30_000 })
  })
  test('its own column keeps the probability', () => {
    const after = move(2, 'new', 1)
    expect(ids(after, 'new')).toEqual([2, 1])
    expect(after.totals).toEqual(start.totals)
  })
  test('the original board is unchanged', () => expect(ids(start, 'new')).toEqual([1, 2]))
})
