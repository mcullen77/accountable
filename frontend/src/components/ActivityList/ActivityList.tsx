import type { ReactNode } from 'react'

import type { Activity } from '@/api/types'
import { dateTime } from '@/lib/format'
import { ArrowRight, ICON_SIZE } from '@/components/icons'
import { OwnerLink } from '@/components/RecordLink/RecordLink'
import { ACTIVITY_ICONS, describe, KIND_NAMES } from './activityKinds'
import styles from './ActivityList.module.css'

interface Extras {
  /** Whether to name the contact or deal the activity belongs to */
  showOwner: (activity: Activity) => boolean
  followUp?: (activity: Activity) => ReactNode
  actions?: (activity: Activity) => ReactNode
}

/** Activities and stage changes in the order given. */
export const ActivityList = ({ activities, ...extras }: Extras & { activities: Activity[] }) => (
  <ul>
    {activities.map((activity) => (
      <ActivityItem key={activity.id} activity={activity} {...extras} />
    ))}
  </ul>
)

const ActivityItem = ({ activity, showOwner, followUp, actions }: Extras & { activity: Activity }) => (
  <li className={styles.item} data-kind={activity.kind}>
    <KindIcon activity={activity} />
    <div>
      <p className={styles.text}>
        {describe(activity)}
        <StageDots activity={activity} />
      </p>
      {activity.lost_reason && <p className={styles.text}>Reason: {activity.lost_reason}</p>}
      <p className={styles.detail}>
        {showOwner(activity) && (
          <>
            <OwnerLink activity={activity} />,{' '}
          </>
        )}
        <time dateTime={activity.occurred_at}>{dateTime(activity.occurred_at)}</time>
      </p>
      {followUp?.(activity)}
    </div>
    {actions?.(activity)}
  </li>
)

function KindIcon({ activity: { kind, to_stage } }: { activity: Activity }) {
  const Icon = ACTIVITY_ICONS[kind]
  return (
    <span className={styles.icon} data-stage={to_stage ?? undefined} title={KIND_NAMES[kind]}>
      <Icon size={ICON_SIZE.inline} aria-hidden />
      <span className="hidden-text">{KIND_NAMES[kind]}</span>
    </span>
  )
}

/** The colours of the stages a deal moved between. */
const StageDots = ({ activity: { from_stage, to_stage } }: { activity: Activity }) =>
  from_stage &&
  to_stage && (
    <span className={styles.stages} aria-hidden>
      <i data-stage={from_stage} />
      <ArrowRight size={ICON_SIZE.tiny} />
      <i data-stage={to_stage} />
    </span>
  )
