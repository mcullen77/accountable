import type { Deal } from '@/api/types'
import { money, percent, shortDate } from '@/lib/format'
import { isLate, STAGE_IDS, STAGE_NAMES } from '@/lib/rules'
import { LateBadge, StageBadge } from '@/components/Badges/Badges'
import type { TableColumn } from '@/components/DataTable/tableColumn'
import { OrganizationLink, RecordLink } from '@/components/RecordLink/RecordLink'

export const dealColumnsFor = (today: string): TableColumn<Deal>[] => [
  {
    id: 'name',
    name: 'Name',
    value: (row) => row.name,
    text: (row) => row.name,
    cell: (row) => <RecordLink kind="deals" id={row.id} name={row.name} />,
  },
  {
    id: 'organization',
    name: 'Organization',
    value: (row) => row.organization_name,
    text: (row) => row.organization_name ?? 'No organization',
    cell: (row) => <OrganizationLink record={row} />,
  },
  {
    id: 'contact',
    name: 'Main contact',
    value: (row) => row.main_contact_name,
    text: (row) => row.main_contact_name,
    cell: (row) => <RecordLink kind="contacts" id={row.main_contact_id} name={row.main_contact_name} />,
  },
  {
    id: 'stage',
    name: 'Stage',
    value: (row) => STAGE_IDS.indexOf(row.stage),
    text: (row) => STAGE_NAMES[row.stage],
    cell: (row) => <StageBadge stage={row.stage} />,
  },
  {
    id: 'value',
    name: 'Value',
    value: (row) => row.value_cents,
    cell: (row) => money(row.value_cents),
    align: 'right',
  },
  {
    id: 'probability',
    name: 'Probability',
    value: (row) => row.probability,
    cell: (row) => percent(row.probability),
    align: 'right',
  },
  {
    id: 'expected',
    name: 'Expected',
    value: (row) => row.expected_cents,
    cell: (row) => money(row.expected_cents),
    align: 'right',
  },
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
