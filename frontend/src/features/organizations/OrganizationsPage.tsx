import { useState } from 'react'

import { useList } from '@/api/queries'
import type { Organization } from '@/api/types'
import { Button } from '@/components/Button/Button'
import { DataTable } from '@/components/DataTable/DataTable'
import { RowActions } from '@/components/DataTable/RowActions'
import { DeleteRecordDialog } from '@/components/DeleteRecordDialog/DeleteRecordDialog'
import { Page } from '@/components/Page/Page'
import { Loaded } from '@/components/States/States'
import { ORGANIZATION_COLUMNS } from './organizationColumns'
import { OrganizationForm } from './OrganizationForm'

export function OrganizationsPage() {
  const query = useList('organizations')
  const [editing, setEditing] = useState<Organization | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Organization | null>(null)
  return (
    <Page title="Organizations">
      <Loaded query={query}>
        {(rows) => (
          <DataTable
            noun="organizations"
            rows={rows}
            columns={ORGANIZATION_COLUMNS}
            sortBy={{ id: 'name', desc: false }}
            actions={(row) => (
              <RowActions name={row.name} onEdit={() => setEditing(row)} onDelete={() => setDeleting(row)} />
            )}
            addButton={
              <Button look="primary" onClick={() => setEditing('new')}>
                New organization
              </Button>
            }
          />
        )}
      </Loaded>
      <p className="footnote">All amounts in US dollars</p>
      {editing && (
        <OrganizationForm organization={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />
      )}
      {deleting && <DeleteRecordDialog kind="organizations" record={deleting} onClose={() => setDeleting(null)} />}
    </Page>
  )
}
