import { expect, test } from 'vitest'

import { board, deal } from '@/test/data'
import { cardBelow, describePlace, type Lanes, lanesOf, place, stageOf } from './lanes'

const LANES: Lanes = { new: [1, 2, 3], qualified: [4], proposal: [], negotiation: [], won: [], lost: [] }
const MISSING = 99

test('the lanes are the deal ids in each column, in order', () => {
  const deals = [deal(1), deal(4, { stage: 'qualified' }), deal(2), deal(3)]
  expect(lanesOf(board(deals))).toEqual(LANES)
})

test.each([
  ['up its own column', { id: 3, stage: 'new', index: 0 }, { new: [3, 1, 2] }],
  ['down its own column', { id: 1, stage: 'new', index: 2 }, { new: [2, 3, 1] }],
  ['into another column', { id: 2, stage: 'qualified', index: 1 }, { new: [1, 3], qualified: [4, 2] }],
  ['into an empty column', { id: 4, stage: 'won', index: 0 }, { qualified: [], won: [4] }],
  ['onto the board', { id: MISSING, stage: 'lost', index: 0 }, { lost: [MISSING] }],
] as const)('a card can be put %s', (_where, spot, changed) => {
  expect(place(LANES, spot)).toEqual({ ...LANES, ...changed })
})

test('a card that is not on the board has no stage, and none below it', () => {
  expect(stageOf(LANES, MISSING)).toBeUndefined()
  expect(cardBelow(LANES, MISSING)).toBeNull()
})

test('a place is described by stage and position', () => {
  expect(describePlace(LANES, 2)).toBe('New, place 2 of 3')
})
