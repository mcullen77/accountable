import type { ContactStatus, StageId } from '@/api/types'
import { STAGE_NAMES, STATUS_NAMES } from '@/lib/rules'
import { Clock, ICON_SIZE } from '@/components/icons'
import styles from './Badges.module.css'

export const StageBadge = ({ stage }: { stage: StageId }) => (
  <span className={`${styles.badge} ${styles.stage}`} data-stage={stage}>
    {STAGE_NAMES[stage]}
  </span>
)

export const StatusBadge = ({ status }: { status: ContactStatus }) => (
  <span className={styles.badge}>{STATUS_NAMES[status]}</span>
)

/** Marks a late deal or an overdue follow-up with an icon and a word, never colour alone. */
export const AlertBadge = ({ children }: { children: string }) => (
  <span className={`${styles.badge} ${styles.alert}`}>
    <Clock size={ICON_SIZE.badge} strokeWidth={2.2} aria-hidden />
    {children}
  </span>
)

export const LateBadge = () => <AlertBadge>Late</AlertBadge>

export const CountPill = ({ count, look }: { count: number; look?: 'red' | 'white' }) => (
  <span className={`${styles.pill} ${look ? styles[look] : ''}`}>{count.toLocaleString('en-US')}</span>
)
