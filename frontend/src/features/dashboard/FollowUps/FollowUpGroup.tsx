import { useToday } from '@/api/queries'
import type { Activity } from '@/api/types'
import { daysBetween, plural, shortDate } from '@/lib/format'
import { CountPill } from '@/components/Badges/Badges'
import { ContactsIcon, DealsIcon, ICON_SIZE } from '@/components/icons'
import { OwnerLink } from '@/components/RecordLink/RecordLink'
import styles from './FollowUps.module.css'

interface Props {
  name: 'Overdue' | 'Upcoming'
  items: Activity[]
  /** The ones being marked done */
  leaving: number[]
  onDone: (activity: Activity) => void
}

/** One heading and its follow-ups, or nothing if there are none. */
export function FollowUpGroup({ name, items, leaving, onDone }: Props) {
  const late = name === 'Overdue'
  if (!items.length) return null
  return (
    <>
      <h3 className={styles.group}>
        {name}
        <CountPill count={items.length} look={late ? 'red' : undefined} />
      </h3>
      <ul className={styles.followUps} aria-label={`${name} follow-ups`}>
        {items.map((item) => (
          <FollowUpRow key={item.id} item={item} late={late} going={leaving.includes(item.id)} onDone={onDone} />
        ))}
      </ul>
    </>
  )
}

interface RowProps {
  item: Activity
  late: boolean
  going: boolean
  onDone: (activity: Activity) => void
}

function FollowUpRow({ item, late, going, onDone }: RowProps) {
  const today = useToday()
  const date = item.follow_up_date!
  const Icon = item.deal_id !== null ? DealsIcon : ContactsIcon
  return (
    <li className={`${styles.followUp} ${late ? styles.overdue : ''} ${going ? styles.leaving : ''}`}>
      <input
        type="checkbox"
        title="Mark done"
        aria-label={`Mark done: ${item.description}`}
        checked={going}
        disabled={going}
        onChange={() => onDone(item)}
      />
      <p>{item.description}</p>
      <time className="mono" dateTime={date}>
        {shortDate(date)}
      </time>
      <span className={styles.owner}>
        <Icon size={ICON_SIZE.note} aria-hidden />
        <OwnerLink activity={item} />
      </span>
      <span className={styles.when}>{whenDue(date, today)}</span>
    </li>
  )
}

function whenDue(date: string, today: string) {
  if (date === today) return 'Today'
  return date < today ? `${plural(daysBetween(date, today), 'day')} overdue` : ''
}
