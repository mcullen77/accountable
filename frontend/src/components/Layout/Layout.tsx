import { Outlet } from 'react-router'

import { useLoadMeta, useRefreshAtMidnight } from '@/api/queries'
import { Loaded } from '@/components/States/States'
import { Sidebar } from './Sidebar'
import styles from './Layout.module.css'

export function Layout() {
  const meta = useLoadMeta()
  useRefreshAtMidnight(meta.data?.today)
  return (
    <div className={styles.layout}>
      <Sidebar counts={meta.data?.counts} />
      <div className={styles.content}>
        <Loaded query={meta}>{() => <Outlet />}</Loaded>
      </div>
    </div>
  )
}
