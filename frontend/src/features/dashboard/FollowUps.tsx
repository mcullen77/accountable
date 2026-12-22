import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { messageOf } from '../../api/client'
import { useSetDone, useToday } from '../../api/queries'
import type { Activity } from '../../api/types'
import { CountPill } from '../../components/Badges'
import { Button } from '../../components/Button'
import { ContactsIcon, DealsIcon } from '../../components/icons'
import { OwnerLink } from '../../components/RecordLink'
import { Empty } from '../../components/States'
import { daysBetween, plural, shortDate } from '../../lib/format'
import styles from './Dashboard.module.css'
import { FollowUpForm } from './FollowUpForm'

export function FollowUps({ overdue, upcoming }: { overdue: Activity[]; upcoming: Activity[] }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const today = useToday()
  const setDone = useSetDone()
  const [leaving, setLeaving] = useState<number[]>([])

  const [adding, setAdding] = useState(false)

  const markDone = async (activity: Activity) => {
    setLeaving((ids) => [...ids, activity.id])
    // The row is about to go, and the focus would go with it
    heading.current?.focus({ preventScroll: true })
    try {
      await setDone.mutateAsync({ id: activity.id, done: true })
      toast.success('Follow-up marked done')
    } catch (error) {
      toast.error(messageOf(error))
    } finally {
      setLeaving((ids) => ids.filter((id) => id !== activity.id))
    }
  }

  const when = (date: string) => {
    if (date === today) return 'Today'
    return date < today ? `${plural(daysBetween(date, today), 'day')} overdue` : ''
  }
  const group = (name: string, items: Activity[], late: boolean) =>
    items.length > 0 && (
      <>
        <h3 className={styles.group}>
          {name}
          <CountPill count={items.length} look={late ? 'red' : undefined} />
        </h3>
        <ul className={styles.followUps} aria-label={`${name} follow-ups`}>
          {items.map((item) => {
            const date = item.follow_up_date!
            const Icon = item.deal_id !== null ? DealsIcon : ContactsIcon
            const going = leaving.includes(item.id)
            return (
              <li key={item.id} className={`${styles.followUp} ${late ? styles.overdue : ''} ${going ? styles.leaving : ''}`}>
                <input
                  type="checkbox"
                  title="Mark done"
                  aria-label={`Mark done: ${item.description}`}
                  checked={going}
                  disabled={going}
                  onChange={() => void markDone(item)}
                />
                <p>{item.description}</p>
                <time className="mono" dateTime={date}>
                  {shortDate(date)}
                </time>
                <span className={styles.owner}>
                  <Icon size={14} aria-hidden />
                  <OwnerLink activity={item} />
                </span>
                <span className={styles.when}>{when(date)}</span>
              </li>
            )
          })}
        </ul>
      </>
    )
  return (
    <section className="panel" aria-labelledby="follow-ups-heading">
      <div className={styles.heading}>
        <h2 id="follow-ups-heading" ref={heading} tabIndex={-1}>
          Follow-ups
        </h2>
        <Button onClick={() => setAdding(true)}>Add follow-up</Button>
      </div>
      {group('Overdue', overdue, true)}
      {group('Upcoming', upcoming, false)}
      {!overdue.length && !upcoming.length && (
        <Empty>No follow-ups.</Empty>
      )}
      {adding && <FollowUpForm onClose={() => setAdding(false)} />}
    </section>
  )
}
