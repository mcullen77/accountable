import type { ReactNode } from 'react'

import type { Dashboard } from '@/api/types'
import { plural, shortMoney } from '@/lib/format'
import styles from './SummaryTiles.module.css'

/** The four figures at the top of the dashboard. */
export function SummaryTiles({ figures }: { figures: Dashboard }) {
  const { months, open } = figures
  const thisMonth = months[months.length - 1]
  return (
    <div className={styles.tiles}>
      <Tile name="Revenue won" value={shortMoney(figures.revenue_won_cents)}>
        Last 12 months, {shortMoney(thisMonth.revenue_cents)} this month
      </Tile>
      <Tile name="Deals won" value={String(figures.deals_won)}>
        Last 12 months, {thisMonth.count} this month
      </Tile>
      <Tile name="Open pipeline" value={shortMoney(open.value_cents)}>
        {plural(open.count, 'deal')}
        {open.late_count > 0 && (
          <>
            , <span className={styles.late}>{open.late_count} late</span>
          </>
        )}
      </Tile>
      <Tile name="Expected revenue" value={shortMoney(open.expected_cents)}>
        Value times probability of close
      </Tile>
    </div>
  )
}

const Tile = ({ name, value, children }: { name: string; value: string; children: ReactNode }) => (
  <div className={`panel ${styles.tile}`} data-tile={name}>
    <p>{name}</p>
    <b className="mono">{value}</b>
    <p>{children}</p>
  </div>
)
