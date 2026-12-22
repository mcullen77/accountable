import type { FunnelStep } from '../../api/types'
import { money, percent, plural, shortMoney } from '../../lib/format'
import { STAGE_NAMES } from '../../lib/rules'
import styles from './Dashboard.module.css'

/** One continuous shape: each band starts at its own stage's width and narrows to the next stage's. */
export function Funnel({ steps }: { steps: FunnelStep[] }) {
  const last = steps.length - 1
  return (
    <div className={styles.funnel} data-chart="funnel" role="table" aria-label="Value that reached each stage, all deals">
      <svg viewBox={`0 0 100 ${steps.length}`} preserveAspectRatio="none" aria-hidden>
        {steps
          .map((step, index) => {
            const top = step.percent / 2
            const bottom = index < last ? steps[index + 1].percent / 2 : top * 0.8
            // A slight overlap hides the join between bands
            const end = index + 1 + (index < last ? 0.02 : 0)
            const points = `${50 - top},${index} ${50 + top},${index} ${50 + bottom},${end} ${50 - bottom},${end}`
            return <polygon key={step.stage} data-stage={step.stage} points={points} />
          })
          .reverse()}
      </svg>
      <div className={styles.funnelHead} role="row">
        <span role="columnheader">
          <span className="hidden-text">Stage and value</span>
        </span>
        <span role="columnheader">Deals</span>
        <span role="columnheader">% of New</span>
      </div>
      {steps.map((step) => (
        <div
          key={step.stage}
          className={styles.step}
          data-stage={step.stage}
          role="row"
          title={`${STAGE_NAMES[step.stage]}: ${money(step.value_cents)}, ${plural(step.count, 'deal')}, ${step.percent}% of New`}
        >
          <span role="cell" className={styles.inside}>
            <b>{STAGE_NAMES[step.stage]}</b>
            <span className="mono">{shortMoney(step.value_cents)}</span>
          </span>
          <span role="cell" className="mono">
            {step.count}
          </span>
          <span role="cell" className="mono">
            {percent(step.percent)}
          </span>
        </div>
      ))}
    </div>
  )
}
