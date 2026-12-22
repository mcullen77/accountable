import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronDown, GripVertical } from 'lucide-react'
import { memo, type Ref } from 'react'
import type { Deal, StageId } from '../../api/types'
import { LateBadge } from '../../components/Badges'
import { Button } from '../../components/Button'
import { MoveMenu } from '../../components/Menu'
import { RecordLink } from '../../components/RecordLink'
import { money, shortDate } from '../../lib/format'
import styles from './Pipeline.module.css'

interface Props {
  deal: Deal
  late: boolean
  onMoveTo: (deal: Deal, stage: StageId) => void
}

/** A card that can be dragged from anywhere on it by mouse, and by its handle with the keyboard. */
export function SortableCard(props: Props) {
  const { deal } = props
  const { setNodeRef, setActivatorNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: deal.id })
  return (
    <article
      ref={setNodeRef}
      className={`${styles.card} ${isDragging ? styles.placeholder : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-card={deal.id}
      aria-label={deal.name}
      onPointerDown={(event) => {
        // React also sends presses in the card's menu here, though the menu is drawn outside the card
        if (event.currentTarget.contains(event.target as Node)) listeners?.onPointerDown(event)
      }}
    >
      <CardBody {...props} gripRef={setActivatorNodeRef} onGripKeyDown={listeners?.onKeyDown as React.KeyboardEventHandler} />
    </article>
  )
}

interface BodyProps extends Props {
  gripRef?: Ref<HTMLButtonElement>
  onGripKeyDown?: React.KeyboardEventHandler
}

const CardBody = memo(function CardBody({ deal, late, onMoveTo, gripRef, onGripKeyDown }: BodyProps) {
  return (
    <>
      <div className={styles.top}>
        <span className={styles.name}>
          <RecordLink kind="deals" id={deal.id} name={deal.name} />
        </span>
        <button
          type="button"
          ref={gripRef}
          className={styles.grip}
          aria-label={`Pick up ${deal.name}`}
          aria-describedby="keyboard-help"
          onKeyDown={onGripKeyDown}
        >
          <GripVertical size={15} aria-hidden />
        </button>
      </div>
      <p>{deal.organization_name ?? 'No organization'}</p>
      <p>{deal.main_contact_name ?? 'No main contact'}</p>
      <div className={styles.figures}>
        <b className="mono">{money(deal.value_cents)}</b>
        {late && <LateBadge />}
      </div>
      <p className="mono">{shortDate(deal.close_date)}</p>
      <MoveMenu
        stage={deal.stage}
        onMove={(stage) => onMoveTo(deal, stage)}
        trigger={
          <Button className={styles.move} aria-label={`Move to another stage: ${deal.name}`} data-move>
            Move to
            <ChevronDown size={13} aria-hidden />
          </Button>
        }
      />
    </>
  )
})

/** The copy that follows the pointer. */
export const LiftedCard = ({ deal, late }: { deal: Deal; late: boolean }) => (
  <div className={`${styles.card} ${styles.lifted}`} aria-hidden inert>
    <CardBody deal={deal} late={late} onMoveTo={() => {}} />
  </div>
)
