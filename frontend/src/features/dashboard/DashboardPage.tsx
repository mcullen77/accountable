import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { dashboardQuery } from '../../api/queries'
import type { Dashboard } from '../../api/types'
import { ActivityList } from '../../components/ActivityList'
import { Page } from '../../components/Page'
import { Empty, Loaded } from '../../components/States'
import { plural, shortMoney } from '../../lib/format'
import { DealsWonChart, RevenueChart } from './charts'
import styles from './Dashboard.module.css'
import { FollowUps } from './FollowUps'
import { Funnel } from './Funnel'
import { OpenPipeline } from './OpenPipeline'

export function DashboardPage() {
  const query = useQuery(dashboardQuery)
  return (
    <Page title="Dashboard">
      <Loaded query={query}>{(figures) => <Figures figures={figures} />}</Loaded>
    </Page>
  )
}

function greeting() {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
}

const Tile = ({ name, value, children }: { name: string; value: string; children: ReactNode }) => (
  <div className={`panel ${styles.tile}`} data-tile={name}>
    <p>{name}</p>
    <b className="mono">{value}</b>
    <p>{children}</p>
  </div>
)

function Figures({ figures }: { figures: Dashboard }) {
  const { months, open } = figures
  const thisMonth = months[months.length - 1]
  return (
    <>
      <p className={styles.greeting}>{greeting()}. Here's how sales are going.</p>
      <div className={`${styles.row} ${styles.tiles}`}>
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
      <div className={`${styles.row} ${styles.wide}`}>
        <section className="panel">
          <h2>Revenue won by month</h2>
          <RevenueChart months={months} />
        </section>
        <section className="panel">
          <h2>Deals won by month</h2>
          <DealsWonChart months={months} />
        </section>
      </div>
      <div className={`${styles.row} ${styles.halves} ${styles.stages}`}>
        <section className="panel">
          <h2>Sales funnel, all deals</h2>
          <Funnel steps={figures.funnel} />
        </section>
        <section className="panel">
          <h2>Open pipeline by stage</h2>
          <OpenPipeline stages={figures.stages} total={figures.open} />
        </section>
      </div>
      <div className={`${styles.row} ${styles.halves}`}>
        <FollowUps overdue={figures.overdue} upcoming={figures.upcoming} />
        <section className="panel" aria-labelledby="recent-heading">
          <h2 id="recent-heading">Recent activity</h2>
          {figures.recent.length ? (
            <ActivityList activities={figures.recent} showOwner={() => true} />
          ) : (
            <Empty>Nothing logged yet.</Empty>
          )}
        </section>
      </div>
      <p className="footnote">All amounts in US dollars</p>
    </>
  )
}
