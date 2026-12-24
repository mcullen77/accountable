// Where a card dragged by mouse would land. In the drag library, a column's id is its stage and a card's is its deal's id.
import {
  type Active,
  closestCenter,
  type CollisionDetection,
  type Over,
  pointerWithin,
  rectIntersection,
} from '@dnd-kit/core'

import type { StageId } from '@/api/types'
import { type Lanes, place, stageOf } from './lanes'

type Pointer = Parameters<CollisionDetection>[0]

/** The column under the pointer, then the nearest card in it. */
export function findTarget(pointer: Pointer, lanes: Lanes | null) {
  const columns = pointer.droppableContainers.filter(({ id }) => typeof id === 'string')
  const inColumns = { ...pointer, droppableContainers: columns }
  const column = pointerWithin(inColumns)[0] ?? rectIntersection(inColumns)[0]
  if (!column) return []
  const inside = lanes?.[column.id as StageId] ?? []
  const cards = pointer.droppableContainers.filter(({ id }) => typeof id === 'number' && inside.includes(id))
  const card = closestCenter({ ...pointer, droppableContainers: cards })[0]
  return [card ?? column]
}

const isBelowMiddle = (active: Active, over: Over) =>
  (active.rect.current.translated?.top ?? 0) > over.rect.top + over.rect.height / 2

/** The lanes once a card is dragged into another column. Null while it stays in its own. */
export function dragInto(lanes: Lanes, { active, over }: { active: Active; over: Over }): Lanes | null {
  const id = Number(active.id)
  const overCard = typeof over.id === 'number' ? over.id : null
  const stage = overCard === null ? (over.id as StageId) : stageOf(lanes, overCard)
  if (!stage || stage === stageOf(lanes, id)) return null
  const index =
    overCard === null ? lanes[stage].length : lanes[stage].indexOf(overCard) + Number(isBelowMiddle(active, over))
  return place(lanes, { id, stage, index })
}

/** The lanes once a card is let go. Within a column, it takes the place of the card it is over. */
export function dropOn(lanes: Lanes, { active, over }: { active: Active; over: Over }): Lanes {
  const id = Number(active.id)
  if (typeof over.id !== 'number' || over.id === id) return lanes
  const stage = stageOf(lanes, over.id)
  if (!stage || stage !== stageOf(lanes, id)) return lanes
  return place(lanes, { id, stage, index: lanes[stage].indexOf(over.id) })
}
