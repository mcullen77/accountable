import { useState } from 'react'
import { useParams } from 'react-router'

import { useRecord } from '@/api/queries'
import type { OrganizationDetail } from '@/api/types'
import { money } from '@/lib/format'
import { StatusBadge } from '@/components/Badges/Badges'
import { Button } from '@/components/Button/Button'
import { RecordLink } from '@/components/RecordLink/RecordLink'
import { DealRows } from '@/components/RecordPage/DealRows'
import type { Detail } from '@/components/RecordPage/DetailsPanel'
import { LinkedPanel } from '@/components/RecordPage/LinkedPanel'
import { RecordPage } from '@/components/RecordPage/RecordPage'
import { Timeline } from '@/components/Timeline/Timeline'
import { ContactForm } from '@/features/contacts/ContactForm'
import { DealForm } from '@/features/deals/DealForm/DealForm'
import { OrganizationForm } from './OrganizationForm'
import { WebsiteLink } from './WebsiteLink'

export function OrganizationPage() {
  const id = Number(useParams().id)
  const query = useRecord('organizations', id)
  const [adding, setAdding] = useState<'contact' | 'deal' | null>(null)
  return (
    <RecordPage
      kind="organizations"
      query={query}
      details={detailsOf}
      form={(organization, onClose) => <OrganizationForm organization={organization} onClose={onClose} />}
    >
      {(organization) => (
        <>
          <LinkedPanel name="Contacts" action={<Button onClick={() => setAdding('contact')}>New contact</Button>}>
            {organization.contacts.map((contact) => (
              <li key={contact.id}>
                <span>
                  <RecordLink kind="contacts" id={contact.id} name={contact.name} />
                  {contact.job_title && <span className="soft">, {contact.job_title}</span>}
                </span>
                <StatusBadge status={contact.status} />
              </li>
            ))}
            {!organization.contacts.length && <li className="soft">No contacts.</li>}
          </LinkedPanel>
          <LinkedPanel
            name="Deals"
            action={
              <Button aria-label={`New deal with ${organization.name}`} onClick={() => setAdding('deal')}>
                New deal
              </Button>
            }
          >
            <DealRows deals={organization.deals} />
          </LinkedPanel>
          <Timeline kind="organizations" id={id} />
          {adding === 'contact' && <ContactForm organizationId={id} onClose={() => setAdding(null)} />}
          {adding === 'deal' && <DealForm organizationId={id} onClose={() => setAdding(null)} />}
        </>
      )}
    </RecordPage>
  )
}

const detailsOf = (organization: OrganizationDetail): Detail[] => [
  ['Industry', organization.industry],
  ['Website', organization.website && <WebsiteLink url={organization.website} />],
  ['Contacts', <span className="mono">{organization.contacts.length}</span>],
  ['Open deals', <span className="mono">{organization.open_deal_count}</span>],
  ['Open value', <span className="mono">{money(organization.open_value_cents)}</span>],
  ['Notes', organization.notes],
]
