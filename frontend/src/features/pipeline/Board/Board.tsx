import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { DndContext, DragOverlay, MeasuringStrategy } from '@dnd-kit/core'

import { usePipeline, useToday } from '@/api/queries'
import type { Deal, Pipeline, StageId } from '@/api/types'
import { useMoveDeal } from '@/api/useMoveDeal'
import { isLate, topDealOf } from '@/lib/rules'
import { LostReasonDialog } from '@/components/LostReasonDialog/LostReasonDialog'
import { DealForm } from '@/features/deals/DealForm/DealForm'
import { BoardColumn } from '@/features/pipeline/BoardColumn/BoardColumn'
import { LiftedCard, SortableCard } from '@/features/pipeline/DealCard/DealCard'
import { focusCard, MOVE_BUTTON } from '@/features/pipeline/dragging/focusCard'
import { type Drop, useCardDrag } from '@/features/pipeline/dragging/useCardDrag'
import { BoardSummary } from './BoardSummary'
import styles from './Board.module.css'

const MEASURING = { droppable: { strategy: MeasuringStrategy.Always } }

// The board makes its own announcements, with names in place of ids
const SILENT = {
  announcements: {
    onDragStart: () => undefined,
    onDragOver: () => undefined,
    onDragEnd: () => undefined,
    onDragCancel: () => undefined,
  },
  restoreFocus: false,
}

export function Board({ loaded }: { loaded: Pipeline }) {
  // Read here too, so a move shows in the same draw as the end of a drag
  const { data: board = loaded } = usePipeline()
  const today = useToday()
  const moveDeal = useMoveDeal()
  const [adding, setAdding] = useState<StageId | null>(null)
  const [losing, setLosing] = useState<Drop | null>(null)

  /** Save a move, unless it is to Lost, which asks for a reason first. */
  const onDrop = useCallback(
    (drop: Drop) => {
      const asksWhy = drop.stage === 'lost' && drop.deal.stage !== 'lost'
      if (asksWhy) setLosing(drop)
      else moveDeal(drop)
      return asksWhy
    },
    [moveDeal],
  )
  const { deals, lanes, draggingId, message, release, handlers } = useCardDrag({ board, onDrop })

  /** From the "Move to" menu: to the top of the column. */
  const latest = useRef(board)
  useLayoutEffect(() => {
    latest.current = board
  }, [board])
  const onMoveTo = useCallback(
    (deal: Deal, stage: StageId) => {
      const beforeId = topDealOf(latest.current, stage)?.id ?? null
      if (!onDrop({ deal, stage, beforeId, focus: MOVE_BUTTON })) focusCard(deal.id, MOVE_BUTTON)
    },
    [onDrop],
  )

  const lifted = draggingId === null ? undefined : deals.get(draggingId)
  return (
    <>
      <BoardSummary totals={board.totals} />
      <p id="keyboard-help" hidden>
        Press Space to pick up the card, the arrow keys to move it, Space again to drop it, or Escape to cancel.
      </p>
      <p className="hidden-text" role="status">
        {message}
      </p>
      <DndContext {...handlers} measuring={MEASURING} accessibility={SILENT}>
        <div className={styles.board}>
          {board.columns.map((column) => (
            <BoardColumn
              key={column.stage}
              column={column}
              cards={lanes[column.stage]}
              over={draggingId !== null && lanes[column.stage].includes(draggingId)}
              onAdd={() => setAdding(column.stage)}
            >
              {lanes[column.stage].map((id) => {
                const deal = deals.get(id)
                return deal && <SortableCard key={id} deal={deal} late={isLate(deal, today)} onMoveTo={onMoveTo} />
              })}
            </BoardColumn>
          ))}
        </div>
        <DragOverlay dropAnimation={null}>
          {lifted && <LiftedCard deal={lifted} late={isLate(lifted, today)} />}
        </DragOverlay>
      </DndContext>
      {adding && <DealForm stage={adding} onClose={() => setAdding(null)} />}
      {losing && (
        <LostReasonDialog
          dealName={losing.deal.name}
          onConfirm={(lostReason) => moveDeal({ ...losing, lostReason })}
          onClose={() => {
            // Closed before the card is given the focus, or a slow draw would let the dialog take it back
            flushSync(() => {
              release()
              setLosing(null)
            })
            if (losing.focus) focusCard(losing.deal.id, losing.focus)
          }}
        />
      )}
    </>
  )
}
