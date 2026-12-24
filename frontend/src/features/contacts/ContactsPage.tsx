import { useMemo, useState } from 'react'

import { useList } from '@/api/queries'
import type { Contact, ContactStatus } from '@/api/types'
import { Button } from '@/components/Button/Button'
import { DataTable } from '@/components/DataTable/DataTable'
import { RowActions } from '@/components/DataTable/RowActions'
import { DeleteRecordDialog } from '@/components/DeleteRecordDialog/DeleteRecordDialog'
import { FilterBar } from '@/components/FilterBar/FilterBar'
import { Page } from '@/components/Page/Page'
import { Loaded } from '@/components/States/States'
import { CONTACT_COLUMNS } from './contactColumns'
import { ContactForm } from './ContactForm'

const FILTERS: [ContactStatus | null, string][] = [
  [null, 'All'],
  ['lead', 'Leads'],
  ['qualified', 'Qualified'],
  ['customer', 'Customers'],
]

export function ContactsPage() {
  const query = useList('contacts')
  const [status, setStatus] = useState<ContactStatus | null>(null)
  const [editing, setEditing] = useState<Contact | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Contact | null>(null)
  const shown = useMemo(
    () => (query.data ?? []).filter((row) => !status || row.status === status),
    [query.data, status],
  )
  return (
    <Page title="Contacts">
      <Loaded query={query}>
        {(everyone) => (
          <DataTable
            // Each filter starts again from its first page, keeping nothing hidden
            key={status}
            noun="contacts"
            rows={shown}
            columns={CONTACT_COLUMNS}
            sortBy={{ id: 'name', desc: false }}
            filter={
              <FilterBar
                label="Status"
                options={FILTERS.map(([value, name]) => ({
                  value,
                  name,
                  count: everyone.filter((row) => !value || row.status === value).length,
                }))}
                value={status}
                onChange={setStatus}
              />
            }
            actions={(row) => (
              <RowActions name={row.name} onEdit={() => setEditing(row)} onDelete={() => setDeleting(row)} />
            )}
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
