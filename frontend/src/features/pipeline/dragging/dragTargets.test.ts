import type { Active, ClientRect, DroppableContainer, Over, UniqueIdentifier } from '@dnd-kit/core'
import { describe, expect, test } from 'vitest'

import { dragInto, dropOn, findTarget } from './dragTargets'
import type { Lanes } from './lanes'

const LANES: Lanes = { new: [1, 2, 3], qualified: [4, 5], proposal: [], negotiation: [], won: [], lost: [] }
const DRAGGED = 1
const MISSING = 99

const COLUMN = { width: 200, height: 600 }
const CARD = { width: 200, height: 100 }

const box = ({
  left,
  top,
  width,
  height,
}: {
  left: number
  top: number
  width: number
  height: number
}): ClientRect => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
})
const ABOVE = box({ left: 0, top: 0, ...CARD })
const OVER = box({ left: 0, top: 200, ...CARD })
const BELOW = box({ left: 0, top: 260, ...CARD })

const dragged = (translated: ClientRect | null): Active => ({
  id: DRAGGED,
  data: { current: undefined },
  rect: { current: { initial: ABOVE, translated } },
})
const over = (id: UniqueIdentifier): Over => ({ id, rect: OVER, disabled: false, data: { current: undefined } })

describe('dragging over another column', () => {
  test.each([
    ['above a card when over its top half', ABOVE, 5, [4, 1, 5]],
    ['below a card when past its middle', BELOW, 5, [4, 5, 1]],
    ['above a card when its place is not known yet', null, 4, [1, 4, 5]],
    ['at the end when over the column itself', ABOVE, 'qualified', [4, 5, 1]],
  ])('puts the card %s', (_place, at, target, qualified) => {
    expect(dragInto(LANES, { active: dragged(at), over: over(target) })).toEqual({ ...LANES, new: [2, 3], qualified })
  })
  test.each([
    ['its own column', 'new'],
    ['a card in its own column', 2],
    ['a card that has gone', MISSING],
  ])('changes nothing over %s', (_target, id) => {
    expect(dragInto(LANES, { active: dragged(ABOVE), over: over(id) })).toBeNull()
  })
})

describe('letting go', () => {
  test('over a card in the same column takes its place', () => {
    expect(dropOn(LANES, { active: dragged(BELOW), over: over(3) })).toEqual({ ...LANES, new: [2, 3, 1] })
  })
  test.each([
    ['itself', DRAGGED],
    ['a column', 'new'],
    ['a card in another column', 4],
    ['a card that has gone', MISSING],
  ])('over %s leaves the cards as they are', (_target, id) => {
    expect(dropOn(LANES, { active: dragged(BELOW), over: over(id) })).toBe(LANES)
  })
})

describe('finding the target', () => {
  const PLACES: [UniqueIdentifier, ClientRect][] = [
    ['new', box({ left: 0, top: 0, ...COLUMN })],
    [2, box({ left: 0, top: 100, ...CARD })],
    [3, box({ left: 0, top: 200, ...CARD })],
    ['qualified', box({ left: 200, top: 0, ...COLUMN })],
    [4, box({ left: 200, top: 100, ...CARD })],
    ['proposal', box({ left: 400, top: 0, ...COLUMN })],
  ]
  const container = ([id, rect]: [UniqueIdentifier, ClientRect]): DroppableContainer => ({
    id,
    key: id,
    data: { current: undefined },
    disabled: false,
    node: { current: null },
    rect: { current: rect },
  })
  /** The dragged card is centred on the pointer. */
  const targetAt = (point: { x: number; y: number }, { lanes = LANES, seen = true }: Partial<Options> = {}) =>
    findTarget(
      {
        active: dragged(null),
        collisionRect: box({ left: point.x - CARD.width / 2, top: point.y - CARD.height / 2, ...CARD }),
        droppableRects: new Map(PLACES),
        droppableContainers: PLACES.map(container),
        pointerCoordinates: seen ? point : null,
      },
      lanes,
    ).map(({ id }) => id)
  interface Options {
    lanes: Lanes | null
    /** Whether the pointer's own place is known */
    seen: boolean
  }

  test.each([
    ['the nearest card in the column', { x: 100, y: 240 }, 3],
    ['only cards in the column under the pointer', { x: 210, y: 240 }, 4],
    ['the column, if it is empty', { x: 500, y: 150 }, 'proposal'],
  ])('is %s', (_target, point, id) => expect(targetAt(point)).toEqual([id]))

  test('is nothing away from the board', () => expect(targetAt({ x: 2000, y: 2000 })).toEqual([]))
  test('is the column the card covers most, without a pointer', () => {
    expect(targetAt({ x: 480, y: 150 }, { seen: false })).toEqual(['proposal'])
  })
  test('is the column itself when no card is held', () => {
    expect(targetAt({ x: 100, y: 240 }, { lanes: null })).toEqual(['new'])
  })
})
