import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { listQuery } from '../../api/queries'
import type { Organization } from '../../api/types'
import { Button } from '../../components/Button'
import { DataTable, type TableColumn } from '../../components/DataTable'
import { DeleteRecordDialog } from '../../components/DeleteRecordDialog'
import { Page } from '../../components/Page'
import { RecordLink } from '../../components/RecordLink'
import { RowActions } from '../../components/RowActions'
import { Loaded } from '../../components/States'
import { money } from '../../lib/format'
import { OrganizationForm } from './OrganizationForm'
import { WebsiteLink } from './WebsiteLink'

const COLUMNS: TableColumn<Organization>[] = [
  { id: 'name', name: 'Name', value: (row) => row.name, text: (row) => row.name, cell: (row) => <RecordLink kind="organizations" id={row.id} name={row.name} /> },
  { id: 'industry', name: 'Industry', value: (row) => row.industry, text: (row) => row.industry, cell: (row) => row.industry },
  { id: 'website', name: 'Website', value: (row) => row.website, text: (row) => row.website, cell: (row) => row.website && <WebsiteLink url={row.website} /> },
  { id: 'contacts', name: 'Contacts', value: (row) => row.contact_count, cell: (row) => row.contact_count, align: 'right' },
  { id: 'deals', name: 'Open deals', value: (row) => row.open_deal_count, cell: (row) => row.open_deal_count, align: 'right' },
  { id: 'open', name: 'Open value', value: (row) => row.open_value_cents, cell: (row) => money(row.open_value_cents), align: 'right' },
]

export function OrganizationsPage() {
  const query = useQuery(listQuery('organizations'))
  const [editing, setEditing] = useState<Organization | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Organization | null>(null)
  return (
    <Page title="Organizations">
      <Loaded query={query}>
        {(rows) => (
          <DataTable
            noun="organizations"
            rows={rows}
            columns={COLUMNS}
            sortBy={{ id: 'name', desc: false }}
            actions={(row) => <RowActions name={row.name} onEdit={() => setEditing(row)} onDelete={() => setDeleting(row)} />}
            addButton={
              <Button look="primary" onClick={() => setEditing('new')}>
                New organization
              </Button>
            }
          />
        )}
      </Loaded>
      <p className="footnote">All amounts in US dollars</p>
      {editing && <OrganizationForm organization={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteRecordDialog kind="organizations" record={deleting} onClose={() => setDeleting(null)} />}
    </Page>
  )
}
