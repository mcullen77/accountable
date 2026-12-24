import { describe, expect, test } from 'vitest'

import { moveByKey } from './keyboardMovement'
import { cardBelow, type Lanes } from './lanes'

const LANES: Lanes = { new: [1, 2, 3], qualified: [4], proposal: [], negotiation: [5, 6], won: [], lost: [7] }
const after = (id: number, key: string) => moveByKey(LANES, { id, key })

describe('P13: arrow keys', () => {
  test('within a column', () => {
    expect(after(1, 'ArrowDown')).toMatchObject({ lanes: { new: [2, 1, 3] }, target: 2 })
    expect(after(3, 'ArrowUp')).toMatchObject({ lanes: { new: [1, 3, 2] }, target: 2 })
  })
  test.each([
    [1, 'ArrowUp'],
    [3, 'ArrowDown'],
    [1, 'ArrowLeft'],
    [7, 'ArrowRight'],
  ])('card %i stops at the end for %s', (id, key) => expect(after(id, key)).toBeNull())
  test('across columns, at the same height', () => {
    expect(after(1, 'ArrowRight')).toMatchObject({ lanes: { new: [2, 3], qualified: [1, 4] }, target: 4 })
  })
  test('across to a shorter column, at its end', () => {
    expect(after(3, 'ArrowRight')).toMatchObject({ lanes: { new: [1, 2], qualified: [4, 3] }, target: 4 })
  })
  test('into an empty column and out again', () => {
    const inside = after(4, 'ArrowRight')
    expect(inside).toMatchObject({ lanes: { qualified: [], proposal: [4] }, target: 'proposal' })
    expect(moveByKey(inside!.lanes, { id: 4, key: 'ArrowRight' })).toMatchObject({
      lanes: { proposal: [], negotiation: [4, 5, 6] },
    })
  })
  test('other keys do nothing', () => expect(after(1, 'a')).toBeNull())
  test('the card below says where a card was put', () => {
    expect([cardBelow(LANES, 1), cardBelow(LANES, 3)]).toEqual([2, null])
  })
})
