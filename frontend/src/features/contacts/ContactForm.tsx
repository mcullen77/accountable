import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { listQuery, useSaveRecord } from '../../api/queries'
import type { Contact, ContactStatus } from '../../api/types'
import { Combobox } from '../../components/Combobox'
import { Pair, SelectField, TextField, Warning } from '../../components/Field'
import { FormDialog } from '../../components/FormDialog'
import { plural } from '../../lib/format'
import { STATUS_NAMES } from '../../lib/rules'
import { contactSchema } from '../../lib/schemas'

const STATUSES = (Object.keys(STATUS_NAMES) as ContactStatus[]).map((value) => ({ value, name: STATUS_NAMES[value] }))

interface Props {
  contact?: Contact
  /** Chosen for a new contact */
  organizationId?: number
  onClose: () => void
}

export function ContactForm({ contact, organizationId, onClose }: Props) {
  const save = useSaveRecord('contacts', contact?.id)
  const { data: organizations = [] } = useQuery(listQuery('organizations'))
  const form = useForm<z.input<typeof contactSchema>, unknown, z.output<typeof contactSchema>>({
    resolver: zodResolver(contactSchema),
    mode: 'onTouched',
    defaultValues: {
      name: contact?.name ?? '',
      email: contact?.email ?? '',
      phone: contact?.phone ?? '',
      job_title: contact?.job_title ?? '',
      organization_id: contact?.organization_id ?? organizationId ?? null,
      status: contact?.status ?? 'lead',
    },
  })
  const { errors } = form.formState
  const loses = contact && contact.main_deal_count > 0 && form.watch('organization_id') !== contact.organization_id
  return (
    <FormDialog
      title={contact ? 'Edit contact' : 'New contact'}
      saveLabel="Save contact"
      form={form}
      onSave={async (values) => {
        await save.mutateAsync(values)
        toast.success('Contact saved')
      }}
      onClose={onClose}
    >
      <TextField label="Name" required error={errors.name?.message} {...form.register('name')} />
      <Pair>
        <TextField label="Email" type="email" error={errors.email?.message} {...form.register('email')} />
        <TextField label="Phone" type="tel" error={errors.phone?.message} {...form.register('phone')} />
      </Pair>
      <TextField label="Job title" error={errors.job_title?.message} {...form.register('job_title')} />
      <Controller
        control={form.control}
        name="organization_id"
        render={({ field, fieldState }) => (
          <Combobox
            label="Organization"
            options={organizations}
            placeholder="No organization"
            none="No organization"
            error={fieldState.error?.message}
            {...field}
          />
        )}
      />
      {loses && (
        <Warning>
          {contact.name} is the main contact on {plural(contact.main_deal_count, 'deal')} with {contact.organization_name}.
          Changing the organization will remove them from {contact.main_deal_count === 1 ? 'that deal' : 'those deals'}.
        </Warning>
      )}
      <SelectField label="Status" options={STATUSES} error={errors.status?.message} {...form.register('status')} />
    </FormDialog>
  )
}
