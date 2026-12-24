import { useCallback, useRef, useState } from 'react'

import {
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'

import type { Deal, Pipeline, StageId } from '@/api/types'
import { dragInto, dropOn, findTarget } from './dragTargets'
import { focusCard, GRIP } from './focusCard'
import { moveByKey } from './keyboardMovement'
import { cardBelow, describePlace, type Lanes, lanesOf, stageOf } from './lanes'

/** How far the mouse moves before a press becomes a drag, in pixels. */
const DRAG_DISTANCE = 6

/** A card that is held, and where it would land. Not dragging once it is dropped but not yet saved. */
interface Held {
  id: number
  lanes: Lanes
  dragging: boolean
}

export interface Drop {
  deal: Deal
  stage: StageId
  beforeId: number | null
  /** The control to focus once the card has moved */
  focus?: string
}

interface Options {
  board: Pipeline
  /** Saves the drop. Answers true if the card should stay where it is, because something is still being asked. */
  onDrop: (drop: Drop) => boolean
}

/** Dragging cards by mouse and keyboard: where they are now, and what screen readers are told. */
export function useCardDrag({ board, onDrop }: Options) {
  const [message, setMessage] = useState('')
  // While a card is held, or Lost is asking for a reason, the board shows these lanes and not the saved ones
  const [held, setHeld] = useState<Held | null>(null)
  // The same, kept up to date between draws, because keys can arrive faster than draws
  const current = useRef<Lanes | null>(null)
  const byKeyboard = useRef(false)

  const deals = new Map(board.columns.flatMap((column) => column.deals).map((deal) => [deal.id, deal]))
  const nameOf = (id: number) => deals.get(id)?.name ?? ''

  const hold = (next: Held) => {
    current.current = next.lanes
    setHeld(next)
  }
  const release = () => {
    current.current = null
    setHeld(null)
  }
  const cancel = (id: number) => {
    setMessage(`${nameOf(id)} is back where it was.`)
    release()
    if (byKeyboard.current) focusCard(id, GRIP)
  }

  const moveWithKeys: KeyboardCoordinateGetter = (event, { context: { active, droppableRects } }) => {
    if (!event.code.startsWith('Arrow')) return undefined
    event.preventDefault()
    const id = Number(active?.id)
    const step = current.current && moveByKey(current.current, { id, key: event.code })
    if (!step) return undefined
    hold({ id, lanes: step.lanes, dragging: true })
    setMessage(`${nameOf(id)} is in ${describePlace(step.lanes, id)}.`)
    const rect = droppableRects.get(step.target)
    return rect && { x: rect.left, y: rect.top }
  }
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: DRAG_DISTANCE } }),
    useSensor(KeyboardSensor, { coordinateGetter: moveWithKeys }),
  )

  // The keyboard places cards itself
  const collisionDetection: CollisionDetection = useCallback(
    (pointer) => (byKeyboard.current ? [] : findTarget(pointer, current.current)),
    [],
  )

  const onDragStart = ({ active, activatorEvent }: DragStartEvent) => {
    const id = Number(active.id)
    const lanes = lanesOf(board)
    byKeyboard.current = activatorEvent instanceof KeyboardEvent
    hold({ id, lanes, dragging: true })
    setMessage(`Picked up ${nameOf(id)}. It is in ${describePlace(lanes, id)}.`)
  }

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (byKeyboard.current || !over || !current.current) return
    const lanes = dragInto(current.current, { active, over })
    if (lanes) hold({ id: Number(active.id), lanes, dragging: true })
  }

  /** Where the card was let go, or null if that was nowhere. */
  const finalLanes = ({ active, over }: DragEndEvent) => {
    if (byKeyboard.current || !current.current) return current.current
    return over && dropOn(current.current, { active, over })
  }

  const onDragEnd = (event: DragEndEvent) => {
    const id = Number(event.active.id)
    const deal = deals.get(id)
    const lanes = finalLanes(event)
    if (!deal || !lanes) return cancel(id)
    const stage = stageOf(lanes, id)!
    const beforeId = cardBelow(lanes, id)
    if (stage === deal.stage && beforeId === cardBelow(lanesOf(board), id)) return cancel(id)
    setMessage(`${deal.name} was dropped in ${describePlace(lanes, id)}.`)
    const focus = byKeyboard.current ? GRIP : undefined
    if (onDrop({ deal, stage, beforeId, focus })) return hold({ id, lanes, dragging: false })
    release()
    if (focus) focusCard(id, focus)
  }

  return {
    deals,
    lanes: held?.lanes ?? lanesOf(board),
    /** The card following the pointer, if there is one */
    draggingId: held?.dragging ? held.id : null,
    message,
    release,
    handlers: {
      sensors,
      collisionDetection,
      onDragStart,
      onDragOver,
      onDragEnd,
      onDragCancel: ({ active }: Pick<DragEndEvent, 'active'>) => cancel(Number(active.id)),
    },
  }
}
