import { type ReactNode, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { ApiError, HTTP } from '@/api/client'
import type { Loadable } from '@/api/queries'
import type { RecordKind } from '@/api/types'
import { RECORD_NOUNS } from '@/lib/rules'
import { DeleteRecordDialog } from '@/components/DeleteRecordDialog/DeleteRecordDialog'
import { Page } from '@/components/Page/Page'
import { Empty, Loaded } from '@/components/States/States'
import { type Detail, DetailsPanel } from './DetailsPanel'
import styles from './RecordPage.module.css'

interface Props<T> {
  kind: RecordKind
  query: Loadable<T>
  details: (record: T) => Detail[]
  /** The edit form for the record */
  form: (record: T, onClose: () => void) => ReactNode
  /** Extra buttons beside Edit and Delete */
  buttons?: (record: T) => ReactNode
  children: (record: T) => ReactNode
}

/** The record has gone, or its address was never a record's. */
const isMissing = (error: Error | null) =>
  error instanceof ApiError && (error.status === HTTP.NOT_FOUND || error.status === HTTP.INVALID)

/** A record's page: its details on the left, linked records and the timeline on the right. */
export function RecordPage<T extends { id: number; name: string }>(props: Props<T>) {
  const { kind, query, details, form, buttons, children } = props
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null)
  const navigate = useNavigate()
  const close = () => setOpen(null)
  if (isMissing(query.error)) return <MissingRecord kind={kind} />
  return (
    <Page title={query.data?.name ?? ''}>
      <Loaded query={query}>
        {(record) => (
          <div className={styles.columns}>
            <DetailsPanel details={details(record)} onEdit={() => setOpen('edit')} onDelete={() => setOpen('delete')}>
              {buttons?.(record)}
            </DetailsPanel>
            <div className={styles.main}>{children(record)}</div>
            {open === 'edit' && form(record, close)}
            {open === 'delete' && (
              <DeleteRecordDialog
                kind={kind}
                record={record}
                onDeleted={() => void navigate(`/${kind}`)}
                onClose={close}
              />
            )}
          </div>
        )}
      </Loaded>
    </Page>
  )
}

const MissingRecord = ({ kind }: { kind: RecordKind }) => (
  <Page title="Not found">
    <Empty
      action={
        <Link className="link" to={`/${kind}`}>
          See all {kind}
        </Link>
      }
    >
      That {RECORD_NOUNS[kind]} no longer exists.
    </Empty>
  </Page>
)
