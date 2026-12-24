import { messageOf } from '@/api/client'
import { useSetDone } from '@/api/mutations'
import { useToday } from '@/api/queries'
import type { Activity } from '@/api/types'
import { shortDate } from '@/lib/format'
import { notify } from '@/lib/notify'
import { followUpState } from '@/lib/rules'
import { describe } from '@/components/ActivityList/activityKinds'
import { AlertBadge } from '@/components/Badges/Badges'
import styles from './FollowUp.module.css'

/** An activity's follow-up date and whether it is done, or nothing if it has no follow-up. */
export function FollowUp({ activity }: { activity: Activity }) {
  const state = followUpState(activity, useToday())
  if (state === 'none' || !activity.follow_up_date) return null
  return (
    <div className={styles.followUp}>
      <span>Follow up by {shortDate(activity.follow_up_date)}</span>
      {state === 'overdue' && <AlertBadge>Overdue</AlertBadge>}
      {state === 'upcoming' && <span className="soft">Upcoming</span>}
      <DoneBox activity={activity} />
    </div>
  )
}

function DoneBox({ activity }: { activity: Activity }) {
  const setDone = useSetDone()
  const save = (done: boolean) =>
    setDone.mutate({ id: activity.id, done }, { onError: (error) => notify.error(messageOf(error)) })
  return (
    <label>
      <input
        type="checkbox"
        aria-label={`Done: ${describe(activity)}`}
        checked={setDone.isPending ? setDone.variables.done : activity.done}
        disabled={setDone.isPending}
        onChange={(event) => save(event.target.checked)}
      />
      Done
    </label>
  )
}
