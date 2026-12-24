import { useState } from 'react'

import type { ActivityOwner } from '@/api/mutations'
import { useTimeline } from '@/api/queries'
import type { Activity, RecordKind } from '@/api/types'
import { ActivityList } from '@/components/ActivityList/ActivityList'
import { Button } from '@/components/Button/Button'
import { Empty, Loaded } from '@/components/States/States'
import { ActivityDialog } from './ActivityDialog'
import { ActivityMenu } from './ActivityMenu'
import { DeleteActivityDialog } from './DeleteActivityDialog'
import { FollowUp } from './FollowUp'
import styles from './Timeline.module.css'

interface Props {
  kind: RecordKind
  id: number
  /** What "Log activity" logs on. An organization has no activities of its own, so it has none. */
  owner?: ActivityOwner
}

/** A record's own activities need no label. */
const needsLabel = (kind: RecordKind, activity: Activity) =>
  kind === 'organizations' || (kind === 'contacts' && activity.deal_id !== null)

export function Timeline({ kind, id, owner }: Props) {
  const query = useTimeline(kind, id)
  const [editing, setEditing] = useState<Activity | ActivityOwner | null>(null)
  const [deleting, setDeleting] = useState<Activity | null>(null)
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
              showOwner={(activity) => needsLabel(kind, activity)}
              followUp={(activity) => <FollowUp activity={activity} />}
              actions={(activity) => <ActivityMenu activity={activity} onEdit={setEditing} onDelete={setDeleting} />}
            />
          )
        }
      </Loaded>
      {editing && <ActivityDialog target={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteActivityDialog activity={deleting} onClose={() => setDeleting(null)} />}
    </section>
  )
}
