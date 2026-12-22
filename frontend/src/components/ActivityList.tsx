import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Activity } from '../api/types'
import { dateTime } from '../lib/format'
import styles from './ActivityList.module.css'
import { ACTIVITY_ICONS, describe, KIND_NAMES } from './activityKinds'
import { OwnerLink } from './RecordLink'

interface Props {
  activities: Activity[]
  /** Whether to name the contact or deal the activity belongs to */
  showOwner: (activity: Activity) => boolean
  followUp?: (activity: Activity) => ReactNode
  actions?: (activity: Activity) => ReactNode
}

/** Activities and stage changes in the order given. */
export const ActivityList = ({ activities, showOwner, followUp, actions }: Props) => (
  <ul>
    {activities.map((activity) => {
      const Icon = ACTIVITY_ICONS[activity.kind]
      return (
        <li key={activity.id} className={styles.item} data-kind={activity.kind}>
          <span className={styles.icon} data-stage={activity.to_stage ?? undefined} title={KIND_NAMES[activity.kind]}>
            <Icon size={15} aria-hidden />
            <span className="hidden-text">{KIND_NAMES[activity.kind]}</span>
          </span>
          <div>
            <p className={styles.text}>
              {describe(activity)}
              {activity.from_stage && activity.to_stage && (
                <span className={styles.stages} aria-hidden>
                  <i data-stage={activity.from_stage} />
                  <ArrowRight size={12} />
                  <i data-stage={activity.to_stage} />
                </span>
              )}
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
    })}
  </ul>
)

export const followUpStyle = styles.followUp
