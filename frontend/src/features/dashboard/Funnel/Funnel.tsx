import type { FunnelStep } from '@/api/types'
import { money, percent, plural, shortMoney } from '@/lib/format'
import { FULL_PERCENT, STAGE_NAMES } from '@/lib/rules'
import styles from './Funnel.module.css'

const MIDDLE = FULL_PERCENT / 2
// The last band has no stage after it, so it narrows a little by itself
const LAST_BAND_TAPER = 0.8
// Hides the join between bands
const OVERLAP = 0.02

/** The corners of one stage's band, in a box 100 wide with each band 1 high. */
function bandPoints(steps: FunnelStep[], index: number) {
  const next = steps[index + 1]
  const top = steps[index].percent / 2
  const bottom = next ? next.percent / 2 : top * LAST_BAND_TAPER
  const end = index + 1 + (next ? OVERLAP : 0)
  return `${MIDDLE - top},${index} ${MIDDLE + top},${index} ${MIDDLE + bottom},${end} ${MIDDLE - bottom},${end}`
}

/** One continuous shape: each band starts at its own stage's width and narrows to the next stage's. */
export function Funnel({ steps }: { steps: FunnelStep[] }) {
  return (
    <div
      className={styles.funnel}
      data-chart="funnel"
      role="table"
      aria-label="Value that reached each stage, all deals"
    >
      <svg viewBox={`0 0 ${FULL_PERCENT} ${steps.length}`} preserveAspectRatio="none" aria-hidden>
        {steps
          .map(({ stage }, index) => <polygon key={stage} data-stage={stage} points={bandPoints(steps, index)} />)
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
        <StepRow key={step.stage} step={step} />
      ))}
    </div>
  )
}

const StepRow = ({ step: { stage, count, value_cents, percent: share } }: { step: FunnelStep }) => (
  <div
    className={styles.step}
    data-stage={stage}
    role="row"
    title={`${STAGE_NAMES[stage]}: ${money(value_cents)}, ${plural(count, 'deal')}, ${percent(share)} of New`}
  >
    <span role="cell" className={styles.inside}>
      <b>{STAGE_NAMES[stage]}</b>
      <span className="mono">{shortMoney(value_cents)}</span>
    </span>
    <span role="cell" className="mono">
      {count}
    </span>
    <span role="cell" className="mono">
      {percent(share)}
    </span>
  </div>
)
