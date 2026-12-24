import { describe, expect, test } from 'vitest'

import { board, deal, META, TODAY } from '@/test/data'
import { type BoardMove, followUpState, isLate, moveOnBoard, STAGE_IDS, usualProbability } from './rules'

describe('P11: late deals', () => {
  test.each(STAGE_IDS)('%s is late only if open and due before today', (stage) => {
    expect(isLate({ stage, close_date: '2026-12-21' }, TODAY)).toBe(stage !== 'won' && stage !== 'lost')
  })
  test.each([TODAY, '2026-12-23'])('a deal due on %s is not late', (close_date) => {
    expect(isLate({ stage: 'new', close_date }, TODAY)).toBe(false)
  })
})

test.each([
  { follow_up_date: '2026-12-21', done: false, state: 'overdue' },
  { follow_up_date: TODAY, done: false, state: 'upcoming' },
  { follow_up_date: '2028-01-01', done: false, state: 'upcoming' },
  { follow_up_date: '2026-12-21', done: true, state: 'done' },
  { follow_up_date: null, done: false, state: 'none' },
])('A8: a follow-up on $follow_up_date, done $done, is $state', ({ state, ...activity }) => {
  expect(followUpState(activity, TODAY)).toBe(state)
})

describe('P9: the board after a move', () => {
  const start = board([
    deal(1, { value_cents: 10_000 }),
    deal(2, { value_cents: 20_000, probability: 50 }),
    deal(3, { stage: 'proposal', value_cents: 30_000 }),
  ])
  const move = (change: Pick<BoardMove, 'id' | 'stage'> & Partial<BoardMove>) =>
    moveOnBoard(start, { beforeId: null, usualProbability: usualProbability(META.stages, change.stage), ...change })
  const ids = (result: typeof start, stage: string) =>
    result.columns.find((column) => column.stage === stage)!.deals.map(({ id }) => id)

  test('another column takes its usual probability, and the totals change', () => {
    const after = move({ id: 2, stage: 'proposal', beforeId: 3 })
    expect(ids(after, 'proposal')).toEqual([2, 3])
    expect(after.columns[2]).toMatchObject({ count: 2, value_cents: 50_000, expected_cents: 20_000 })
    expect(after.columns[0]).toMatchObject({ count: 1, value_cents: 10_000, expected_cents: 1_000 })
    expect(after.totals).toEqual({ count: 3, value_cents: 60_000, expected_cents: 21_000 })
  })
  test('won leaves the open totals', () => {
    const after = move({ id: 3, stage: 'won' })
    expect(after.totals).toEqual({ count: 2, value_cents: 30_000, expected_cents: 11_000 })
    expect(after.columns[4]).toMatchObject({ count: 1, expected_cents: 30_000 })
  })
  test('its own column keeps the probability', () => {
    const after = move({ id: 2, stage: 'new', beforeId: 1 })
    expect(ids(after, 'new')).toEqual([2, 1])
    expect(after.totals).toEqual(start.totals)
  })
  test('the original board is unchanged', () => expect(ids(start, 'new')).toEqual([1, 2]))
})
