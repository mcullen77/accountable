import { Link, NavLink } from 'react-router'

import type { Meta } from '@/api/types'
import { CountPill } from '@/components/Badges/Badges'
import {
  ContactsIcon,
  DealsIcon,
  type Icon,
  ICON_SIZE,
  LayoutDashboard,
  OrganizationsIcon,
  PipelineIcon,
} from '@/components/icons'
import { DarkModeSwitch } from './DarkModeSwitch'
import styles from './Sidebar.module.css'

type Counts = Meta['counts']

interface Section {
  to: string
  name: string
  icon: Icon
  count: keyof Counts
  /** What the count is of, for screen readers and as a tooltip */
  of: string
  /** Whether the count is a warning, which is red and hidden at 0 */
  alert?: boolean
}

const SECTIONS: Section[] = [
  {
    to: '/',
    name: 'Dashboard',
    icon: LayoutDashboard,
    count: 'overdue_follow_ups',
    of: 'overdue follow-ups',
    alert: true,
  },
  { to: '/pipeline', name: 'Pipeline', icon: PipelineIcon, count: 'late_deals', of: 'late deals', alert: true },
  { to: '/deals', name: 'Deals', icon: DealsIcon, count: 'deals', of: 'deals' },
  { to: '/organizations', name: 'Organizations', icon: OrganizationsIcon, count: 'organizations', of: 'organizations' },
  { to: '/contacts', name: 'Contacts', icon: ContactsIcon, count: 'contacts', of: 'contacts' },
]

/** The sections, with their counts once they have loaded, and the switch for dark mode. */
export const Sidebar = ({ counts }: { counts?: Counts }) => (
  <aside className={styles.sidebar}>
    <Link className={styles.mark} to="/">
      <img src="/favicon.svg" width="24" height="24" alt="" />
      Accountable
    </Link>
    <nav aria-label="Main">
      {SECTIONS.map((section) => (
        <SectionLink key={section.to} section={section} count={counts?.[section.count]} />
      ))}
    </nav>
    <div className={styles.foot}>
      <DarkModeSwitch />
    </div>
  </aside>
)

function SectionLink({ section, count }: { section: Section; count?: number }) {
  const { to, name, icon: Icon, of, alert } = section
  const showsCount = count !== undefined && (count > 0 || !alert)
  return (
    <NavLink to={to} end={to === '/'} className={styles.item}>
      <Icon size={ICON_SIZE.button} aria-hidden />
      {name}
      {showsCount && (
        <span className={styles.count} title={`${count} ${of}`}>
          <CountPill count={count} look={alert ? 'red' : undefined} />
          <span className="hidden-text"> {of}</span>
        </span>
      )}
    </NavLink>
  )
}
