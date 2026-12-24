import { Link } from 'react-router'

import type { Dashboard } from '@/api/types'
import { plural, shortMoney } from '@/lib/format'
import { STAGE_NAMES } from '@/lib/rules'
import { StageBadge } from '@/components/Badges/Badges'
import { StageBar } from './StageBar'
import styles from './OpenPipeline.module.css'

type Stages = Dashboard['stages']

/** Each open stage's share of the value as one bar, with the figures and a link to its deals below. */
export const OpenPipeline = ({ stages, total }: { stages: Stages; total: Dashboard['open'] }) => (
  <div data-chart="stages">
    <StageBar stages={stages} total={total.value_cents} />
    <table className={styles.legend}>
      <caption className="hidden-text">Open pipeline by stage</caption>
      <thead>
        <tr>
          <th scope="col">Stage</th>
          <th scope="col">Deals</th>
          <th scope="col">Value</th>
          <th scope="col">Expected</th>
        </tr>
      </thead>
      <tbody>
        {stages.map((figures) => (
          <StageRow key={figures.stage} figures={figures} />
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Total</th>
          <td>
            {plural(total.count, 'deal')}
            <Late count={total.late_count} />
          </td>
          <Amounts figures={total} />
        </tr>
      </tfoot>
    </table>
  </div>
)

const StageRow = ({ figures }: { figures: Stages[number] }) => (
  <tr>
    <th scope="row">
      <StageBadge stage={figures.stage} />
    </th>
    <td>
      <StageLink figures={figures} />
      <Late count={figures.late_count} />
    </td>
    <Amounts figures={figures} />
  </tr>
)

function StageLink({ figures: { stage, count } }: { figures: Stages[number] }) {
  if (count === 0) return 'No deals'
  const deals = plural(count, 'deal')
  return (
    <Link className="link record-link" to={`/deals?stage=${stage}`} aria-label={`${deals} in ${STAGE_NAMES[stage]}`}>
      {deals}
    </Link>
  )
}

const Late = ({ count }: { count: number }) => count > 0 && <span className={styles.late}>, {count} late</span>

const Amounts = ({ figures }: { figures: Dashboard['open'] }) => (
  <>
    <td className="mono">{shortMoney(figures.value_cents)}</td>
    <td className="mono">{shortMoney(figures.expected_cents)}</td>
  </>
)
