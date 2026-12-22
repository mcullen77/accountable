import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { listQuery, useToday } from '../../api/queries'
import type { Deal } from '../../api/types'
import { LateBadge, StageBadge } from '../../components/Badges'
import { Button } from '../../components/Button'
import { DataTable, type TableColumn } from '../../components/DataTable'
import { DeleteRecordDialog } from '../../components/DeleteRecordDialog'
import { FilterBar } from '../../components/FilterBar'
import { Page } from '../../components/Page'
import { OrganizationLink, RecordLink } from '../../components/RecordLink'
import { RowActions } from '../../components/RowActions'
import { Loaded } from '../../components/States'
import { money, percent, shortDate } from '../../lib/format'
import { isLate, STAGE_IDS, STAGE_NAMES } from '../../lib/rules'
import { DealForm } from './DealForm'

const columnsFor = (today: string): TableColumn<Deal>[] => [
  { id: 'name', name: 'Name', value: (row) => row.name, text: (row) => row.name, cell: (row) => <RecordLink kind="deals" id={row.id} name={row.name} /> },
  { id: 'organization', name: 'Organization', value: (row) => row.organization_name, text: (row) => row.organization_name ?? 'No organization', cell: (row) => <OrganizationLink record={row} /> },
  { id: 'contact', name: 'Main contact', value: (row) => row.main_contact_name, text: (row) => row.main_contact_name, cell: (row) => <RecordLink kind="contacts" id={row.main_contact_id} name={row.main_contact_name} /> },
  { id: 'stage', name: 'Stage', value: (row) => STAGE_IDS.indexOf(row.stage), text: (row) => STAGE_NAMES[row.stage], cell: (row) => <StageBadge stage={row.stage} /> },
  { id: 'value', name: 'Value', value: (row) => row.value_cents, cell: (row) => money(row.value_cents), align: 'right' },
  { id: 'probability', name: 'Probability', value: (row) => row.probability, cell: (row) => percent(row.probability), align: 'right' },
  { id: 'expected', name: 'Expected', value: (row) => row.expected_cents, cell: (row) => money(row.expected_cents), align: 'right' },
  {
    id: 'close',
    name: 'Close date',
    value: (row) => row.close_date,
    text: (row) => `${shortDate(row.close_date)}${isLate(row, today) ? ' late' : ''}`,
    cell: (row) => (
      <>
        {isLate(row, today) && <LateBadge />} <span className="nowrap">{shortDate(row.close_date)}</span>
      </>
    ),
    align: 'right',
  },
]

export function DealsPage() {
  const query = useQuery(listQuery('deals'))
  const today = useToday()
  const columns = useMemo(() => columnsFor(today), [today])
  // In the address, so the dashboard can link to one stage and Back returns to it
  const [address, setAddress] = useSearchParams()
  const stage = STAGE_IDS.find((id) => id === address.get('stage')) ?? null
  const shown = useMemo(() => (query.data ?? []).filter((row) => !stage || row.stage === stage), [query.data, stage])
  const [editing, setEditing] = useState<Deal | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Deal | null>(null)
  return (
    <Page title="Deals">
      <Loaded query={query}>
        {(everything) => (
          <DataTable
            // Each filter starts again from its first page, keeping nothing hidden
            key={stage}
            noun="deals"
            rows={shown}
            columns={columns}
            sortBy={{ id: 'close', desc: true }}
            filter={
              <FilterBar
                label="Stage"
                options={[
                  { value: null, name: 'All', count: everything.length },
                  ...STAGE_IDS.map((id) => ({
                    value: id,
                    name: STAGE_NAMES[id],
                    count: everything.filter((row) => row.stage === id).length,
                  })),
                ]}
                value={stage}
                onChange={(next) => setAddress(next ? { stage: next } : {}, { replace: true })}
              />
            }
            actions={(row) => <RowActions name={row.name} onEdit={() => setEditing(row)} onDelete={() => setDeleting(row)} />}
            addButton={
              <Button aria-label="New deal in the table" onClick={() => setEditing('new')}>
                New deal
              </Button>
            }
          />
        )}
      </Loaded>
      <p className="footnote">All amounts in US dollars</p>
      {editing && <DealForm deal={editing === 'new' ? undefined : editing} stage={stage ?? undefined} onClose={() => setEditing(null)} />}
      {deleting && <DeleteRecordDialog kind="deals" record={deleting} onClose={() => setDeleting(null)} />}
    </Page>
  )
}
