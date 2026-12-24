import { useSaveRecord } from '@/api/mutations'
import { useList } from '@/api/queries'
import type { Contact, ContactStatus } from '@/api/types'
import { useSchemaForm } from '@/lib/form'
import { plural } from '@/lib/format'
import { notify } from '@/lib/notify'
import { STATUS_IDS, STATUS_NAMES } from '@/lib/rules'
import { contactSchema } from '@/lib/schemas'
import { ComboboxField } from '@/components/Form/ComboboxField'
import { Pair, SelectField, TextField, Warning } from '@/components/Form/Field'
import { FormDialog } from '@/components/Form/FormDialog'

const STATUSES = STATUS_IDS.map((value) => ({ value, name: STATUS_NAMES[value] }))

interface Props {
  contact?: Contact
  /** Chosen for a new contact */
  organizationId?: number | null
  onClose: () => void
}

const savedValues = (contact: Contact) => ({
  name: contact.name,
  email: contact.email ?? '',
  phone: contact.phone ?? '',
  job_title: contact.job_title ?? '',
  organization_id: contact.organization_id,
  status: contact.status,
})

const blankValues = (organizationId: number | null) => ({
  name: '',
  email: '',
  phone: '',
  job_title: '',
  organization_id: organizationId,
  status: 'lead' as ContactStatus,
})

export function ContactForm({ contact, organizationId = null, onClose }: Props) {
  const save = useSaveRecord('contacts', contact?.id)
  const { data: organizations = [] } = useList('organizations')
  const form = useSchemaForm(contactSchema, contact ? savedValues(contact) : blankValues(organizationId))
  const { errors } = form.formState
  return (
    <FormDialog
      title={contact ? 'Edit contact' : 'New contact'}
      saveLabel="Save contact"
      form={form}
      onSave={async (values) => {
        await save.mutateAsync(values)
        notify.success('Contact saved')
      }}
      onClose={onClose}
    >
      <TextField label="Name" required error={errors.name?.message} {...form.register('name')} />
      <Pair>
        <TextField label="Email" type="email" error={errors.email?.message} {...form.register('email')} />
        <TextField label="Phone" type="tel" error={errors.phone?.message} {...form.register('phone')} />
      </Pair>
      <TextField label="Job title" error={errors.job_title?.message} {...form.register('job_title')} />
      <ComboboxField
        form={form}
        name="organization_id"
        label="Organization"
        options={organizations}
        placeholder="No organization"
        none="No organization"
      />
      {contact && form.watch('organization_id') !== contact.organization_id && <LosesDeals contact={contact} />}
      <SelectField label="Status" options={STATUSES} error={errors.status?.message} {...form.register('status')} />
    </FormDialog>
  )
}

const LosesDeals = ({ contact: { name, main_deal_count: count, organization_name } }: { contact: Contact }) =>
  count > 0 && (
    <Warning>
      {name} is the main contact on {plural(count, 'deal')} with {organization_name}. Changing the organization will
      remove them from {count === 1 ? 'that deal' : 'those deals'}.
    </Warning>
  )
