import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

import { useList, useToday } from '@/api/queries'
import type { Deal } from '@/api/types'
import { STAGE_IDS, STAGE_NAMES } from '@/lib/rules'
import { Button } from '@/components/Button/Button'
import { DataTable } from '@/components/DataTable/DataTable'
import { RowActions } from '@/components/DataTable/RowActions'
import { DeleteRecordDialog } from '@/components/DeleteRecordDialog/DeleteRecordDialog'
import { FilterBar } from '@/components/FilterBar/FilterBar'
import { Page } from '@/components/Page/Page'
import { Loaded } from '@/components/States/States'
import { dealColumnsFor } from './dealColumns'
import { DealForm } from './DealForm/DealForm'

export function DealsPage() {
  const query = useList('deals')
  const today = useToday()
  const columns = useMemo(() => dealColumnsFor(today), [today])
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
            actions={(row) => (
              <RowActions name={row.name} onEdit={() => setEditing(row)} onDelete={() => setDeleting(row)} />
            )}
            addButton={
              <Button aria-label="New deal in the table" onClick={() => setEditing('new')}>
                New deal
              </Button>
            }
          />
        )}
      </Loaded>
      <p className="footnote">All amounts in US dollars</p>
      {editing && (
        <DealForm
          deal={editing === 'new' ? undefined : editing}
          stage={stage ?? undefined}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && <DeleteRecordDialog kind="deals" record={deleting} onClose={() => setDeleting(null)} />}
    </Page>
  )
}
