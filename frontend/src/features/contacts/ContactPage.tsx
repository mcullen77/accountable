import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { recordQuery } from '../../api/queries'
import { StatusBadge } from '../../components/Badges'
import { OrganizationLink } from '../../components/RecordLink'
import { DealRows, LinkedPanel, RecordPage } from '../../components/RecordPage'
import { Timeline } from '../../components/Timeline'
import { ContactForm } from './ContactForm'

export function ContactPage() {
  const id = Number(useParams().id)
  const query = useQuery(recordQuery('contacts', id))
  return (
    <RecordPage
      kind="contacts"
      query={query}
      details={(contact) => [
        ['Organization', <OrganizationLink record={contact} />],
        ['Job title', contact.job_title],
        ['Email', contact.email && <a className="link" href={`mailto:${contact.email}`}>{contact.email}</a>],
        ['Phone', contact.phone && <a className="link" href={`tel:${contact.phone}`}>{contact.phone}</a>],
        ['Status', <StatusBadge status={contact.status} />],
      ]}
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
