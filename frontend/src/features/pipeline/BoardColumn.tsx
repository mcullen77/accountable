import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import type { PipelineColumn } from '../../api/types'
import { CountPill } from '../../components/Badges'
import { Button } from '../../components/Button'
import { shortMoney } from '../../lib/format'
import { isOpen, STAGE_NAMES } from '../../lib/rules'
import styles from './Pipeline.module.css'

interface Props {
  column: PipelineColumn
  cards: number[]
  /** Whether a card is being dragged over it */
  over: boolean
  onAdd: () => void
  children: ReactNode
}

export function BoardColumn({ column, cards, over, onAdd, children }: Props) {
  const { stage, count, value_cents, expected_cents } = column
  const { setNodeRef } = useDroppable({ id: stage })
  const name = STAGE_NAMES[stage]
  return (
    <section ref={setNodeRef} className={`${styles.column} ${over ? styles.over : ''}`} aria-label={name} data-column={stage}>
      <div className={styles.head} data-stage={stage}>
        <h2>
          {name}
          <CountPill count={count} look="white" />
        </h2>
        <p>
          <span className="mono">{shortMoney(value_cents)}</span>{' '}
          {isOpen(stage) ? 'total' : <span title="Closed in the last 90 days">in 90 days</span>}
        </p>
        <p>
          <span className="mono">{shortMoney(expected_cents)}</span> expected
        </p>
        <Button className={styles.add} aria-label={`Add deal to ${name}`} onClick={onAdd}>
          <Plus size={16} aria-hidden />
          Add deal
        </Button>
      </div>
      <div className={styles.cards}>
        <SortableContext items={cards} strategy={verticalListSortingStrategy}>
          {children}
        </SortableContext>
      </div>
    </section>
  )
}
