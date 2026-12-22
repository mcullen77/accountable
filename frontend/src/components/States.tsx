import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { messageOf } from '../api/client'
import { Button } from './Button'
import styles from './States.module.css'

export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className={styles.state}>
    <p className={styles.message}>{children}</p>
    {action}
  </div>
)

export const Loading = () => (
  <div className={`${styles.state} ${styles.loading}`} role="status">
    Loading
  </div>
)

export const ErrorState = ({ error, onRetry }: { error: unknown; onRetry: () => void }) => (
  <div className={styles.state} role="alert">
    <p className={styles.message}>This page could not be loaded</p>
    <p>{messageOf(error)}</p>
    <Button onClick={onRetry}>Try again</Button>
  </div>
)

/** Shows a query's data once it has loaded. Data already on screen stays if a refresh fails. */
export function Loaded<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return children(query.data)
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  return <Loading />
}
