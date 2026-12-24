import { useDashboard } from '@/api/queries'
import type { Activity, Dashboard } from '@/api/types'
import { ActivityList } from '@/components/ActivityList/ActivityList'
import { Page } from '@/components/Page/Page'
import { Empty, Loaded } from '@/components/States/States'
import { DealsWonChart } from './charts/DealsWonChart'
import { RevenueChart } from './charts/RevenueChart'
import { FollowUps } from './FollowUps/FollowUps'
import { Funnel } from './Funnel/Funnel'
import { greeting } from './greeting'
import { OpenPipeline } from './OpenPipeline/OpenPipeline'
import { SummaryTiles } from './SummaryTiles/SummaryTiles'
import styles from './Dashboard.module.css'

export function DashboardPage() {
  const query = useDashboard()
  return (
    <Page title="Dashboard">
      <Loaded query={query}>{(figures) => <Figures figures={figures} />}</Loaded>
    </Page>
  )
}

const Figures = ({ figures }: { figures: Dashboard }) => (
  <>
    <p className={styles.greeting}>{greeting(new Date())}. Here's how sales are going.</p>
    <SummaryTiles figures={figures} />
    <div className={`${styles.row} ${styles.wide}`}>
      <section className="panel">
        <h2>Revenue won by month</h2>
        <RevenueChart months={figures.months} />
      </section>
      <section className="panel">
        <h2>Deals won by month</h2>
        <DealsWonChart months={figures.months} />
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
      <RecentActivity activities={figures.recent} />
    </div>
    <p className="footnote">All amounts in US dollars</p>
  </>
)

const RecentActivity = ({ activities }: { activities: Activity[] }) => (
  <section className="panel" aria-labelledby="recent-heading">
    <h2 id="recent-heading">Recent activity</h2>
    {activities.length ? (
      <ActivityList activities={activities} showOwner={() => true} />
    ) : (
      <Empty>Nothing logged yet.</Empty>
    )}
  </section>
)
