import { useParams } from 'react-router'

import { useRecord } from '@/api/queries'
import type { ContactDetail } from '@/api/types'
import { StatusBadge } from '@/components/Badges/Badges'
import { OrganizationLink } from '@/components/RecordLink/RecordLink'
import { DealRows } from '@/components/RecordPage/DealRows'
import type { Detail } from '@/components/RecordPage/DetailsPanel'
import { LinkedPanel } from '@/components/RecordPage/LinkedPanel'
import { RecordPage } from '@/components/RecordPage/RecordPage'
import { Timeline } from '@/components/Timeline/Timeline'
import { ContactForm } from './ContactForm'

export function ContactPage() {
  const id = Number(useParams().id)
  const query = useRecord('contacts', id)
  return (
    <RecordPage
      kind="contacts"
      query={query}
      details={detailsOf}
      form={(contact, onClose) => <ContactForm contact={contact} onClose={onClose} />}
    >
      {(contact) => (
        <>
          <LinkedPanel name="Deals as main contact">
            <DealRows deals={contact.deals} />
          </LinkedPanel>
          <Timeline kind="contacts" id={id} owner={{ contact_id: id }} />
        </>
      )}
    </RecordPage>
  )
}

const detailsOf = (contact: ContactDetail): Detail[] => [
  ['Organization', <OrganizationLink record={contact} />],
  ['Job title', contact.job_title],
  [
    'Email',
    contact.email && (
      <a className="link" href={`mailto:${contact.email}`}>
        {contact.email}
      </a>
    ),
  ],
  [
    'Phone',
    contact.phone && (
      <a className="link" href={`tel:${contact.phone}`}>
        {contact.phone}
      </a>
    ),
  ],
  ['Status', <StatusBadge status={contact.status} />],
]
