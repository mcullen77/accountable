import type { RecordKind, SearchResults } from '@/api/types'
import { shortMoney } from '@/lib/format'
import { STAGE_NAMES, STATUS_NAMES } from '@/lib/rules'

export interface Hit {
  /** The record's address, which also tells the results apart */
  path: string
  name: string
  detail: string
}

export interface HitGroup {
  heading: string
  hits: Hit[]
}

const pathTo = (kind: RecordKind, id: number) => `${kind}/${id}`

/** The search results as they are listed, without the kinds that have none. */
export function groupHits({ organizations, contacts, deals }: SearchResults): HitGroup[] {
  const groups = [
    {
      heading: 'Organizations',
      hits: organizations.map(({ id, name, industry }) => ({
        path: pathTo('organizations', id),
        name,
        detail: industry ?? '',
      })),
    },
    {
      heading: 'Contacts',
      hits: contacts.map(({ id, name, organization_name, status }) => ({
        path: pathTo('contacts', id),
        name,
        detail: [organization_name, STATUS_NAMES[status]].filter(Boolean).join(', '),
      })),
    },
    {
      heading: 'Deals',
      hits: deals.map(({ id, name, stage, value_cents }) => ({
        path: pathTo('deals', id),
        name,
        detail: `${STAGE_NAMES[stage]}, ${shortMoney(value_cents)}`,
      })),
    },
  ]
  return groups.filter(({ hits }) => hits.length > 0)
}
