import { Link } from 'react-router'
import type { Dashboard } from '../../api/types'
import { StageBadge } from '../../components/Badges'
import { money, percent, plural, shortMoney } from '../../lib/format'
import { STAGE_NAMES } from '../../lib/rules'
import styles from './Dashboard.module.css'

interface Props {
  stages: Dashboard['stages']
  total: Dashboard['open']
}

const Late = ({ count }: { count: number }) => count > 0 && <span className={styles.late}>, {count} late</span>

/** Each open stage's share of the value as one bar, with the figures and a link to its deals below. */
export const OpenPipeline = ({ stages, total }: Props) => (
  <div data-chart="stages">
    <div className={styles.stack} aria-hidden>
      {stages
        .filter(({ value_cents }) => value_cents > 0)
        .map(({ stage, value_cents }) => {
          const share = percent(Math.round((100 * value_cents) / total.value_cents))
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
        {stages.map(({ stage, count, late_count, value_cents, expected_cents }) => (
          <tr key={stage}>
            <th scope="row">
              <StageBadge stage={stage} />
            </th>
            <td>
              {count > 0 ? (
                <Link
                  className="link record-link"
                  to={`/deals?stage=${stage}`}
                  aria-label={`${plural(count, 'deal')} in ${STAGE_NAMES[stage]}`}
                >
                  {plural(count, 'deal')}
                </Link>
              ) : (
                'No deals'
              )}
              <Late count={late_count} />
            </td>
            <td className="mono">{shortMoney(value_cents)}</td>
            <td className="mono">{shortMoney(expected_cents)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Total</th>
          <td>
            {plural(total.count, 'deal')}
            <Late count={total.late_count} />
          </td>
          <td className="mono">{shortMoney(total.value_cents)}</td>
          <td className="mono">{shortMoney(total.expected_cents)}</td>
        </tr>
      </tfoot>
    </table>
  </div>
)
