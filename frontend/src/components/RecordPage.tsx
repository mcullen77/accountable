import type { UseQueryResult } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { useToday } from '../api/queries'
import type { Deal, RecordKind } from '../api/types'
import { money, shortDate } from '../lib/format'
import { isLate } from '../lib/rules'
import { LateBadge, StageBadge } from './Badges'
import { Button } from './Button'
import buttonStyles from './Button.module.css'
import { DeleteRecordDialog } from './DeleteRecordDialog'
import { Page } from './Page'
import { RecordLink } from './RecordLink'
import styles from './RecordPage.module.css'
import { Empty, Loaded } from './States'

interface Props<T> {
  kind: RecordKind
  query: UseQueryResult<T>
  details: (record: T) => [name: string, value: ReactNode][]
  /** The edit form for the record */
  form: (record: T, onClose: () => void) => ReactNode
  /** Extra buttons beside Edit and Delete */
  buttons?: (record: T) => ReactNode
  children: (record: T) => ReactNode
}

const NOT_FOUND = { organizations: 'organization', contacts: 'contact', deals: 'deal' }

/** A record's page: its details on the left, linked records and the timeline on the right. */
export function RecordPage<T extends { id: number; name: string }>(props: Props<T>) {
  const { kind, query, details, form, buttons, children } = props
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null)
  const navigate = useNavigate()
  if (query.error instanceof ApiError && [404, 422].includes(query.error.status)) {
    return (
      <Page title="Not found">
        <Empty action={<Link className="link" to={`/${kind}`}>See all {kind}</Link>}>
          That {NOT_FOUND[kind]} no longer exists.
        </Empty>
      </Page>
    )
  }
  return (
    <Page title={query.data?.name ?? ''}>
      <Loaded query={query}>
        {(record) => (
          <div className={styles.columns}>
            <section className="panel" aria-labelledby="details-heading">
              <h2 id="details-heading">Details</h2>
              <dl className={styles.details}>
                {details(record).map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value ?? <span className="soft">None</span>}</dd>
                  </div>
                ))}
              </dl>
              <div className={styles.buttons}>
                {buttons?.(record)}
                <Button title="Edit" aria-label="Edit" onClick={() => setOpen('edit')}>
                  <Pencil size={18} aria-hidden />
                </Button>
                <Button className={buttonStyles.remove} title="Delete" aria-label="Delete" onClick={() => setOpen('delete')}>
                  <Trash2 size={18} aria-hidden />
                </Button>
              </div>
            </section>
            <div className={styles.main}>{children(record)}</div>
            {open === 'edit' && form(record, () => setOpen(null))}
            {open === 'delete' && (
              <DeleteRecordDialog
                kind={kind}
                record={record}
                onDeleted={() => void navigate(`/${kind}`)}
                onClose={() => setOpen(null)}
              />
            )}
          </div>
        )}
      </Loaded>
    </Page>
  )
}

export const LinkedPanel = ({ name, action, children }: { name: string; action?: ReactNode; children: ReactNode }) => (
  <section className="panel" aria-label={name}>
    <div className={styles.heading}>
      <h2>{name}</h2>
      {action}
    </div>
    <ul className={styles.linked}>{children}</ul>
  </section>
)

export function DealRows({ deals }: { deals: Deal[] }) {
  const today = useToday()
  if (!deals.length) return <li className="soft">No deals.</li>
  return deals.map((deal) => (
    <li key={deal.id}>
      <RecordLink kind="deals" id={deal.id} name={deal.name} />
      <span className={styles.figures}>
        <StageBadge stage={deal.stage} />
        <span className="mono">{money(deal.value_cents)}</span>
        <span>
          {isLate(deal, today) && <LateBadge />} <span className="mono">{shortDate(deal.close_date)}</span>
        </span>
      </span>
    </li>
  ))
}
