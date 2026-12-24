import type { Contact } from '@/api/types'
import { STATUS_IDS, STATUS_NAMES } from '@/lib/rules'
import { StatusBadge } from '@/components/Badges/Badges'
import type { TableColumn } from '@/components/DataTable/tableColumn'
import { OrganizationLink, RecordLink } from '@/components/RecordLink/RecordLink'

export const CONTACT_COLUMNS: TableColumn<Contact>[] = [
  {
    id: 'name',
    name: 'Name',
    value: (row) => row.name,
    text: (row) => row.name,
    cell: (row) => <RecordLink kind="contacts" id={row.id} name={row.name} />,
  },
  {
    id: 'organization',
    name: 'Organization',
    value: (row) => row.organization_name,
    text: (row) => row.organization_name ?? 'No organization',
    cell: (row) => <OrganizationLink record={row} />,
  },
  {
    id: 'job',
    name: 'Job title',
    value: (row) => row.job_title,
    text: (row) => row.job_title,
    cell: (row) => row.job_title,
  },
  {
    id: 'email',
    name: 'Email',
    value: (row) => row.email,
    text: (row) => row.email,
    cell: (row) => row.email,
  },
  {
    id: 'phone',
    name: 'Phone',
    value: (row) => row.phone,
    text: (row) => row.phone,
    cell: (row) => row.phone,
  },
  {
    id: 'status',
    name: 'Status',
    value: (row) => STATUS_IDS.indexOf(row.status),
    text: (row) => STATUS_NAMES[row.status],
    cell: (row) => <StatusBadge status={row.status} />,
  },
]
