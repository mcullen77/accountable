import type { Pipeline } from '@/api/types'
import { shortMoney } from '@/lib/format'
import styles from './BoardSummary.module.css'

export const BoardSummary = ({ totals }: { totals: Pipeline['totals'] }) => (
  <div className={styles.summary}>
    <span>
      Open value<b className="mono">{shortMoney(totals.value_cents)}</b>
    </span>
    <span>
      Expected revenue<b className="mono">{shortMoney(totals.expected_cents)}</b>
    </span>
  </div>
)
