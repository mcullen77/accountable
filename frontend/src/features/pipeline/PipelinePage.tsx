import {
  type CollisionDetection,
  closestCenter,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { useQuery } from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'
import { pipelineQuery, useToday } from '../../api/queries'
import type { Deal, Pipeline, StageId } from '../../api/types'
import { useMoveDeal } from '../../api/useMoveDeal'
import { LostReasonDialog } from '../../components/LostReasonDialog'
import { Page } from '../../components/Page'
import { Loaded } from '../../components/States'
import { shortMoney } from '../../lib/format'
import { isLate, STAGE_NAMES } from '../../lib/rules'
import { DealForm } from '../deals/DealForm'
import { BoardColumn } from './BoardColumn'
import { LiftedCard, SortableCard } from './DealCard'
import { moveByKey } from './keyboardMovement'
import { cardBelow, type Lanes, lanesOf, place, stageOf } from './lanes'
import styles from './Pipeline.module.css'

export function PipelinePage() {
  const query = useQuery(pipelineQuery)
  return (
    <Page title="Pipeline">
      <Loaded query={query}>{(board) => <Board loaded={board} />}</Loaded>
      <p className="footnote">
        Drag a card to another column, or use its Move to menu. Won and Lost show deals closed in the last 90 days. All
        amounts in US dollars.
      </p>
    </Page>
  )
}

function Board({ loaded }: { loaded: Pipeline }) {
  // Read here too, so a move shows in the same draw as the end of a drag
  const { data: board = loaded } = useQuery(pipelineQuery)
  const today = useToday()
  const moveDeal = useMoveDeal()
  const [adding, setAdding] = useState<StageId | null>(null)
  const [losing, setLosing] = useState<{ deal: Deal; beforeId: number | null; focus?: string } | null>(null)
  const [message, setMessage] = useState('')

  // While a card is held, or Lost is asking for a reason, the board shows these lanes and not the saved ones
  const [held, setHeld] = useState<{ id: number; lanes: Lanes; dragging: boolean } | null>(null)
  // The same, kept up to date between draws, because keys can arrive faster than draws
  const current = useRef<Lanes | null>(null)
  const byKeyboard = useRef(false)
  const hold = (id: number, lanes: Lanes, dragging = true) => {
    current.current = lanes
    setHeld({ id, lanes, dragging })
  }
  const release = () => {
    current.current = null
    setHeld(null)
  }

  const lanes = held?.lanes ?? lanesOf(board)
  const deals = new Map(board.columns.flatMap((column) => column.deals).map((deal) => [deal.id, deal]))
  const nameOf = (id: number) => deals.get(id)?.name ?? ''
  const whereIs = (id: number, where: Lanes) => {
    const stage = stageOf(where, id)!
    return `${STAGE_NAMES[stage]}, place ${where[stage].indexOf(id) + 1} of ${where[stage].length}`
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: (event, { context: { active, droppableRects } }) => {
        if (!event.code.startsWith('Arrow')) return undefined
        event.preventDefault()
        const id = Number(active?.id)
        const step = current.current && moveByKey(current.current, id, event.code)
        if (!step) return undefined
        hold(id, step.lanes)
        setMessage(`${nameOf(id)} is in ${whereIs(id, step.lanes)}.`)
        const rect = droppableRects.get(step.target)
        return rect && { x: rect.left, y: rect.top }
      },
    }),
  )

  /** The column under the pointer, then the nearest card in it. The keyboard places cards itself. */
  const findTarget: CollisionDetection = useCallback((args) => {
    if (byKeyboard.current) return []
    const columns = args.droppableContainers.filter(({ id }) => typeof id === 'string')
    const inColumns = { ...args, droppableContainers: columns }
    const column = pointerWithin(inColumns)[0] ?? rectIntersection(inColumns)[0]
    if (!column) return []
    const inside = current.current?.[column.id as StageId] ?? []
    const cards = args.droppableContainers.filter(({ id }) => typeof id === 'number' && inside.includes(id))
    const card = closestCenter({ ...args, droppableContainers: cards })[0]
    return [card ?? column]
  }, [])

  const onDragOver = ({ active, over }: DragOverEvent) => {
    const now = current.current
    if (byKeyboard.current || !over || !now) return
    const id = Number(active.id)
    const to = typeof over.id === 'string' ? (over.id as StageId) : stageOf(now, over.id)
    if (!to || to === stageOf(now, id)) return
    let index = now[to].length
    if (typeof over.id === 'number') {
      const top = active.rect.current.translated?.top ?? 0
      index = now[to].indexOf(over.id) + (top > over.rect.top + over.rect.height / 2 ? 1 : 0)
    }
    hold(id, place(now, id, to, index))
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = Number(active.id)
    const deal = deals.get(id)
    let final = current.current
    if (!deal || !final || (!byKeyboard.current && !over)) return cancel(id)
    // Within a column, a dragged card takes the place of the card it is over
    if (!byKeyboard.current && typeof over?.id === 'number' && over.id !== id) {
      const stage = stageOf(final, over.id)
      if (stage && stage === stageOf(final, id)) final = place(final, id, stage, final[stage].indexOf(over.id))
    }
    const stage = stageOf(final, id)!
    const beforeId = cardBelow(final, id)
    const focus = byKeyboard.current ? 'button' : undefined
    if (stage === deal.stage && beforeId === cardBelow(lanesOf(board), id)) return cancel(id)
    setMessage(`${deal.name} was dropped in ${whereIs(id, final)}.`)
    if (stage === 'lost' && deal.stage !== 'lost') {
      hold(id, final, false)
      setLosing({ deal, beforeId, focus })
      return
    }
    moveDeal({ deal, stage, beforeId })
    release()
    if (focus) focusCard(id, focus)
  }

  const cancel = (id: number) => {
    setMessage(`${nameOf(id)} is back where it was.`)
    release()
    if (byKeyboard.current) focusCard(id, 'button')
  }

  /** From the "Move to" menu: to the top of the column. */
  const latest = useRef(board)
  latest.current = board
  const onMoveTo = useCallback(
    (deal: Deal, stage: StageId) => {
      const beforeId = latest.current.columns.find((column) => column.stage === stage)?.deals[0]?.id ?? null
      if (stage === 'lost') return setLosing({ deal, beforeId, focus: '[data-move]' })
      moveDeal({ deal, stage, beforeId })
      focusCard(deal.id, '[data-move]')
    },
    [moveDeal],
  )

  const lifted = held?.dragging ? deals.get(held.id) : undefined
  return (
    <>
      <div className={styles.summary}>
        <span>
          Open value<b className="mono">{shortMoney(board.totals.value_cents)}</b>
        </span>
        <span>
          Expected revenue<b className="mono">{shortMoney(board.totals.expected_cents)}</b>
        </span>
      </div>
      <p id="keyboard-help" hidden>
        Press Space to pick up the card, the arrow keys to move it, Space again to drop it, or Escape to cancel.
      </p>
      <p className="hidden-text" role="status">
        {message}
      </p>
      <DndContext
        sensors={sensors}
        collisionDetection={findTarget}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        // The board makes its own announcements, with names in place of ids
        accessibility={{ announcements: SILENT, restoreFocus: false }}
        onDragStart={({ active, activatorEvent }) => {
          const id = Number(active.id)
          byKeyboard.current = activatorEvent instanceof KeyboardEvent
          const start = lanesOf(board)
          hold(id, start)
          setMessage(`Picked up ${nameOf(id)}. It is in ${whereIs(id, start)}.`)
        }}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={({ active }) => cancel(Number(active.id))}
      >
        <div className={styles.board}>
          {board.columns.map((column) => (
            <BoardColumn
              key={column.stage}
              column={column}
              cards={lanes[column.stage]}
              over={Boolean(held?.dragging && lanes[column.stage].includes(held.id))}
              onAdd={() => setAdding(column.stage)}
            >
              {lanes[column.stage].map((id) => {
                const deal = deals.get(id)
                return deal && <SortableCard key={id} deal={deal} late={isLate(deal, today)} onMoveTo={onMoveTo} />
              })}
            </BoardColumn>
          ))}
        </div>
        <DragOverlay dropAnimation={null}>{lifted && <LiftedCard deal={lifted} late={isLate(lifted, today)} />}</DragOverlay>
      </DndContext>
      {adding && <DealForm stage={adding} onClose={() => setAdding(null)} />}
      {losing && (
        <LostReasonDialog
          dealName={losing.deal.name}
          onConfirm={(lostReason) => moveDeal({ ...losing, stage: 'lost', lostReason })}
          onClose={() => {
            release()
            setLosing(null)
            if (losing.focus) focusCard(losing.deal.id, losing.focus)
          }}
        />
      )}
    </>
  )
}

const SILENT = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
}

/** A moved card is drawn again in its new column, so give the focus back to it once it is there. */
function focusCard(id: number, control: string) {
  setTimeout(() => document.querySelector<HTMLElement>(`[data-card="${id}"] ${control}`)?.focus(), 60)
}
