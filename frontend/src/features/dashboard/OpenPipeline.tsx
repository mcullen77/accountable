import { Link } from 'react-router'
import type { Dashboard } from '../../api/types'
import { StageBadge } from '../../components/Badges'
import { money, plural, shortMoney } from '../../lib/format'
import { STAGE_NAMES } from '../../lib/rules'
import styles from './Dashboard.module.css'

/** The open value in each stage, as one bar with the figures below. */
export const OpenPipeline = ({ stages }: { stages: Dashboard['stages'] }) => (
  <div data-chart="stages">
    <div className={styles.stack}>
      {stages
        .filter(({ value_cents }) => value_cents > 0)
        .map(({ stage, value_cents, count }) => (
          <Link
            key={stage}
            to="/pipeline"
            data-stage={stage}
            style={{ flex: `${value_cents} 0 0` }}
            title={`${STAGE_NAMES[stage]}: ${money(value_cents)}, ${plural(count, 'deal')}`}
            aria-label={`${STAGE_NAMES[stage]}: ${money(value_cents)}, ${plural(count, 'deal')}. Open the pipeline`}
          >
            {STAGE_NAMES[stage]}
          </Link>
        ))}
    </div>
    <table className={styles.legend}>
      <caption className="hidden-text">Open pipeline by stage</caption>
      <thead>
        <tr>
          <th scope="col">Stage</th>
          <th scope="col">Value</th>
          <th scope="col">Expected</th>
        </tr>
      </thead>
      <tbody>
        {stages.map(({ stage, value_cents, expected_cents }) => (
          <tr key={stage}>
            <th scope="row">
              <StageBadge stage={stage} />
            </th>
            <td className="mono">{shortMoney(value_cents)}</td>
            <td className="mono">{shortMoney(expected_cents)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)
