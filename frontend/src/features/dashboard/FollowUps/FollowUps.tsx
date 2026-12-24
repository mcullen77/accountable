import { useRef, useState } from 'react'

import { messageOf } from '@/api/client'
import { useSetDone } from '@/api/mutations'
import type { Activity } from '@/api/types'
import { notify } from '@/lib/notify'
import { Button } from '@/components/Button/Button'
import { Empty } from '@/components/States/States'
import { FollowUpForm } from './FollowUpForm'
import { FollowUpGroup } from './FollowUpGroup'
import styles from './FollowUps.module.css'

export function FollowUps({ overdue, upcoming }: { overdue: Activity[]; upcoming: Activity[] }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const setDone = useSetDone()
  const [leaving, setLeaving] = useState<number[]>([])
  const [adding, setAdding] = useState(false)

  const markDone = async (activity: Activity) => {
    setLeaving((ids) => [...ids, activity.id])
    // The row is about to go, and the focus would go with it
    heading.current?.focus({ preventScroll: true })
    try {
      await setDone.mutateAsync({ id: activity.id, done: true })
      notify.success('Follow-up marked done')
    } catch (error) {
      notify.error(messageOf(error))
    } finally {
      setLeaving((ids) => ids.filter((id) => id !== activity.id))
    }
  }
  const shared = { leaving, onDone: (activity: Activity) => void markDone(activity) }

  return (
    <section className="panel" aria-labelledby="follow-ups-heading">
      <div className={styles.heading}>
        <h2 id="follow-ups-heading" ref={heading} tabIndex={-1}>
          Follow-ups
        </h2>
        <Button onClick={() => setAdding(true)}>Add follow-up</Button>
      </div>
      <FollowUpGroup name="Overdue" items={overdue} {...shared} />
      <FollowUpGroup name="Upcoming" items={upcoming} {...shared} />
      {!overdue.length && !upcoming.length && <Empty>No follow-ups.</Empty>}
      {adding && <FollowUpForm onClose={() => setAdding(false)} />}
    </section>
  )
}
