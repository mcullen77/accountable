import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { listQuery, useAddFollowUp, useToday } from '../../api/queries'
import { LOGGED_KINDS } from '../../components/activityKinds'
import { ChoiceField } from '../../components/ChoiceField'
import { Combobox } from '../../components/Combobox'
import { TextArea, TextField } from '../../components/Field'
import { FormDialog } from '../../components/FormDialog'
import { ContactsIcon, DealsIcon } from '../../components/icons'
import { type followUpSchema, followUpSchemaFor } from '../../lib/schemas'

const ABOUT = [
  { value: 'deal', name: 'Deal', icon: DealsIcon },
  { value: 'contact', name: 'Contact', icon: ContactsIcon },
]

/** Adds a follow-up to any deal or contact, without opening its page first. */
export function FollowUpForm({ onClose }: { onClose: () => void }) {
  const today = useToday()
  const save = useAddFollowUp()
  const form = useForm<z.input<typeof followUpSchema>, unknown, z.output<typeof followUpSchema>>({
    resolver: zodResolver(followUpSchemaFor(today)),
    mode: 'onTouched',
    defaultValues: { about: 'deal', record_id: null, kind: 'note', description: '', follow_up_date: '' },
  })
  const { errors } = form.formState
  const about = form.watch('about')
  const deals = useQuery(listQuery('deals')).data ?? []
  const contacts = useQuery(listQuery('contacts')).data ?? []
  const records = (about === 'deal' ? deals : contacts).toSorted((a, b) => a.name.localeCompare(b.name, 'en'))
  return (
    <FormDialog
      title="Add follow-up"
      saveLabel="Save follow-up"
      form={form}
      onSave={async ({ about, record_id, ...activity }) => {
        const owner = about === 'deal' ? { deal_id: record_id } : { contact_id: record_id }
        await save.mutateAsync({ ...activity, done: false, ...owner })
        toast.success('Follow-up added')
      }}
      onClose={onClose}
    >
      <ChoiceField
        label="Related to"
        options={ABOUT}
        field={form.register('about', { onChange: () => form.resetField('record_id') })}
      />
      <Controller
        control={form.control}
        name="record_id"
        render={({ field, fieldState }) => (
          <Combobox
            label={about === 'deal' ? 'Deal' : 'Contact'}
            required
            options={records}
            placeholder={about === 'deal' ? 'Choose a deal' : 'Choose a contact'}
            error={fieldState.error?.message}
            {...field}
          />
        )}
      />
      <ChoiceField label="Type" options={LOGGED_KINDS} field={form.register('kind')} />
      <TextArea label="Description" required error={errors.description?.message} {...form.register('description')} />
      <TextField
        label="Follow-up date"
        required
        type="date"
        min={today}
        max="9999-12-31"
        error={errors.follow_up_date?.message}
        {...form.register('follow_up_date')}
      />
    </FormDialog>
  )
}
