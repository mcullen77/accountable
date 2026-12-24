import type { Organization } from '@/api/types'
import { money } from '@/lib/format'
import type { TableColumn } from '@/components/DataTable/tableColumn'
import { RecordLink } from '@/components/RecordLink/RecordLink'
import { WebsiteLink } from './WebsiteLink'

export const ORGANIZATION_COLUMNS: TableColumn<Organization>[] = [
  {
    id: 'name',
    name: 'Name',
    value: (row) => row.name,
    text: (row) => row.name,
    cell: (row) => <RecordLink kind="organizations" id={row.id} name={row.name} />,
  },
  {
    id: 'industry',
    name: 'Industry',
    value: (row) => row.industry,
    text: (row) => row.industry,
    cell: (row) => row.industry,
  },
  {
    id: 'website',
    name: 'Website',
    value: (row) => row.website,
    text: (row) => row.website,
    cell: (row) => row.website && <WebsiteLink url={row.website} />,
  },
  {
    id: 'contacts',
    name: 'Contacts',
    value: (row) => row.contact_count,
    cell: (row) => row.contact_count,
    align: 'right',
  },
  {
    id: 'deals',
    name: 'Open deals',
    value: (row) => row.open_deal_count,
    cell: (row) => row.open_deal_count,
    align: 'right',
  },
  {
    id: 'open',
    name: 'Open value',
    value: (row) => row.open_value_cents,
    cell: (row) => money(row.open_value_cents),
    align: 'right',
  },
]
