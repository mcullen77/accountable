import type { Dashboard } from '@/api/types'
import { money, percent } from '@/lib/format'
import { FULL_PERCENT, STAGE_NAMES } from '@/lib/rules'
import styles from './OpenPipeline.module.css'

/** One bar, split by each open stage's share of the value. */
export const StageBar = ({ stages, total }: { stages: Dashboard['stages']; total: number }) => (
  <div className={styles.stack} aria-hidden>
    {stages
      .filter(({ value_cents }) => value_cents > 0)
      .map(({ stage, value_cents }) => {
        const share = percent(Math.round((FULL_PERCENT * value_cents) / total))
        return (
          <div
            key={stage}
            data-stage={stage}
            style={{ flex: `${value_cents} 0 0` }}
            title={`${STAGE_NAMES[stage]}: ${money(value_cents)}, ${share} of the open value`}
          >
            {STAGE_NAMES[stage]}
            <span className="mono">{share}</span>
          </div>
        )
      })}
  </div>
)
