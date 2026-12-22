import { useQuery } from '@tanstack/react-query'
import { Building2, CircleDollarSign, LayoutDashboard, type LucideIcon, SquareKanban, Users } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router'
import { metaQuery, useRefreshAtMidnight } from '../api/queries'
import { CountPill } from './Badges'
import styles from './Layout.module.css'
import { ErrorState, Loading } from './States'

interface Section {
  to: string
  name: string
  icon: LucideIcon
  count: number
  /** What the count is of, for screen readers and as a tooltip */
  of: string
  alert?: boolean
}

export function Layout() {
  const { data, error, refetch } = useQuery(metaQuery)
  useRefreshAtMidnight(data?.today)
  const counts = data?.counts
  const sections: Section[] = [
    { to: '/', name: 'Dashboard', icon: LayoutDashboard, count: counts?.overdue_follow_ups ?? 0, of: 'overdue follow-ups', alert: true },
    { to: '/pipeline', name: 'Pipeline', icon: SquareKanban, count: counts?.late_deals ?? 0, of: 'late deals', alert: true },
    { to: '/deals', name: 'Deals', icon: CircleDollarSign, count: counts?.deals ?? 0, of: 'deals' },
    { to: '/organizations', name: 'Organizations', icon: Building2, count: counts?.organizations ?? 0, of: 'organizations' },
    { to: '/contacts', name: 'Contacts', icon: Users, count: counts?.contacts ?? 0, of: 'contacts' },
  ]
  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar}>
        <Link className={styles.mark} to="/">
          <img src="/favicon.svg" width="24" height="24" alt="" />
          Accountable
        </Link>
        <nav aria-label="Main">
          {sections.map(({ to, name, icon: Icon, count, of, alert }) => (
            <NavLink key={to} to={to} end={to === '/'} className={styles.item}>
              <Icon size={18} strokeWidth={1.8} aria-hidden />
              {name}
              {counts && (count > 0 || !alert) && (
                <span className={styles.count} title={`${count} ${of}`}>
                  <CountPill count={count} look={alert ? 'red' : undefined} />
                  <span className="hidden-text"> {of}</span>
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className={styles.content}>
        {data ? <Outlet /> : error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <Loading />}
      </div>
    </div>
  )
}
