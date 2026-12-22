import { useQuery } from '@tanstack/react-query'
import { Ellipsis } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { messageOf } from '../api/client'
import { type ActivityOwner, timelineQuery, useDeleteActivity, useSetDone, useToday } from '../api/queries'
import type { Activity, RecordKind } from '../api/types'
import { shortDate } from '../lib/format'
import { followUpState } from '../lib/rules'
import { ActivityDialog } from './ActivityDialog'
import { ActivityList, followUpStyle } from './ActivityList'
import { describe } from './activityKinds'
import { AlertBadge } from './Badges'
import { Button } from './Button'
import { ConfirmDialog } from './ConfirmDialog'
import { Menu } from './Menu'
import { Empty, Loaded } from './States'
import styles from './Timeline.module.css'

interface Props {
  kind: RecordKind
  id: number
  /** What "Log activity" logs on. An organization has no activities of its own, so it has none. */
  owner?: ActivityOwner
}

export function Timeline({ kind, id, owner }: Props) {
  const query = useQuery(timelineQuery(kind, id))
  const [editing, setEditing] = useState<Activity | ActivityOwner | null>(null)
  const [deleting, setDeleting] = useState<Activity | null>(null)
  const remove = useDeleteActivity()
  // A record's own activities need no label
  const showOwner = (activity: Activity) =>
    kind === 'organizations' || (kind === 'contacts' && activity.deal_id !== null)
  return (
    <section className="panel" aria-labelledby="timeline-heading">
      <div className={styles.heading}>
        <h2 id="timeline-heading">Timeline</h2>
        {owner && <Button onClick={() => setEditing(owner)}>Log activity</Button>}
      </div>
      <Loaded query={query}>
        {(activities) =>
          activities.length === 0 ? (
            <Empty>Nothing logged yet.</Empty>
          ) : (
            <ActivityList
              activities={activities}
              showOwner={showOwner}
              followUp={(activity) => <FollowUp activity={activity} />}
              actions={(activity) =>
                activity.kind !== 'stage_change' && (
                  <Menu
                    trigger={
                      <Button look="quiet" aria-label={`Edit or delete: ${describe(activity)}`}>
                        <Ellipsis size={18} aria-hidden />
                      </Button>
                    }
                    items={[
                      { key: 'edit', label: 'Edit', onSelect: () => setEditing(activity) },
                      { key: 'delete', label: 'Delete', onSelect: () => setDeleting(activity) },
                    ]}
                  />
                )
              }
            />
          )
        }
      </Loaded>
      {editing && <ActivityDialog target={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete this activity?"
          description={`"${describe(deleting)}" will be deleted. This can't be undone.`}
          action="Delete activity"
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id)
            toast.success('Activity deleted')
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  )
}

function FollowUp({ activity }: { activity: Activity }) {
  const today = useToday()
  const setDone = useSetDone()
  const state = followUpState(activity, today)
  if (state === 'none' || !activity.follow_up_date) return null
  return (
    <div className={followUpStyle}>
      <span>Follow up by {shortDate(activity.follow_up_date)}</span>
      {state === 'overdue' && <AlertBadge>Overdue</AlertBadge>}
      {state === 'upcoming' && <span className="soft">Upcoming</span>}
      <label>
        <input
          type="checkbox"
          aria-label={`Done: ${describe(activity)}`}
          checked={setDone.isPending ? setDone.variables.done : activity.done}
          disabled={setDone.isPending}
          onChange={(event) =>
            setDone.mutate(
              { id: activity.id, done: event.target.checked },
              { onError: (error) => toast.error(messageOf(error)) },
            )
          }
        />
        Done
      </label>
    </div>
  )
}
