import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { listQuery } from '../../api/queries'
import type { Contact, ContactStatus } from '../../api/types'
import { CountPill, StatusBadge } from '../../components/Badges'
import { Button } from '../../components/Button'
import { DataTable, type TableColumn } from '../../components/DataTable'
import { DeleteRecordDialog } from '../../components/DeleteRecordDialog'
import { Page } from '../../components/Page'
import { OrganizationLink, RecordLink } from '../../components/RecordLink'
import { RowActions } from '../../components/RowActions'
import { Loaded } from '../../components/States'
import { STATUS_NAMES } from '../../lib/rules'
import { ContactForm } from './ContactForm'
import styles from './ContactsPage.module.css'

const COLUMNS: TableColumn<Contact>[] = [
  { id: 'name', name: 'Name', value: (row) => row.name, text: (row) => row.name, cell: (row) => <RecordLink kind="contacts" id={row.id} name={row.name} /> },
  { id: 'organization', name: 'Organization', value: (row) => row.organization_name, text: (row) => row.organization_name ?? 'No organization', cell: (row) => <OrganizationLink record={row} /> },
  { id: 'job', name: 'Job title', value: (row) => row.job_title, text: (row) => row.job_title, cell: (row) => row.job_title },
  { id: 'email', name: 'Email', value: (row) => row.email, text: (row) => row.email, cell: (row) => row.email },
  { id: 'phone', name: 'Phone', value: (row) => row.phone, text: (row) => row.phone, cell: (row) => row.phone },
  { id: 'status', name: 'Status', value: (row) => ['lead', 'qualified', 'customer'].indexOf(row.status), text: (row) => STATUS_NAMES[row.status], cell: (row) => <StatusBadge status={row.status} /> },
]

const FILTERS: [ContactStatus | null, string][] = [
  [null, 'All'],
  ['lead', 'Leads'],
  ['qualified', 'Qualified'],
  ['customer', 'Customers'],
]

export function ContactsPage() {
  const query = useQuery(listQuery('contacts'))
  const [status, setStatus] = useState<ContactStatus | null>(null)
  const [editing, setEditing] = useState<Contact | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Contact | null>(null)
  const shown = useMemo(() => (query.data ?? []).filter((row) => !status || row.status === status), [query.data, status])
  return (
    <Page title="Contacts">
      <Loaded query={query}>
        {(everyone) => (
          <DataTable
            // Each filter starts again from its first page, keeping nothing hidden
            key={status}
            noun="contacts"
            rows={shown}
            columns={COLUMNS}
            sortBy={{ id: 'name', desc: false }}
            filter={
              <div className={styles.filter} role="group" aria-label="Status">
                {FILTERS.map(([value, name]) => (
                  <button key={name} type="button" aria-pressed={status === value} onClick={() => setStatus(value)}>
                    {name}
                    <CountPill count={everyone.filter((row) => !value || row.status === value).length} />
                  </button>
                ))}
              </div>
            }
            actions={(row) => <RowActions name={row.name} onEdit={() => setEditing(row)} onDelete={() => setDeleting(row)} />}
            addButton={
              <Button look="primary" onClick={() => setEditing('new')}>
                New contact
              </Button>
            }
          />
        )}
      </Loaded>
      {editing && <ContactForm contact={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteRecordDialog kind="contacts" record={deleting} onClose={() => setDeleting(null)} />}
    </Page>
  )
}
