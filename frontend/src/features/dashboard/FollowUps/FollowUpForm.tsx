import { useAddFollowUp } from '@/api/mutations'
import { useList, useToday } from '@/api/queries'
import { useSchemaForm } from '@/lib/form'
import { LAST_DATE } from '@/lib/format'
import { notify } from '@/lib/notify'
import { followUpSchemaFor } from '@/lib/schemas'
import { LOGGED_KINDS } from '@/components/ActivityList/activityKinds'
import { ChoiceField } from '@/components/Form/ChoiceField'
import { ComboboxField } from '@/components/Form/ComboboxField'
import { TextArea, TextField } from '@/components/Form/Field'
import { FormDialog } from '@/components/Form/FormDialog'
import { ContactsIcon, DealsIcon } from '@/components/icons'

const ABOUT = [
  { value: 'deal', name: 'Deal', icon: DealsIcon },
  { value: 'contact', name: 'Contact', icon: ContactsIcon },
]

/** Adds a follow-up to any deal or contact, without opening its page first. */
export function FollowUpForm({ onClose }: { onClose: () => void }) {
  const today = useToday()
  const save = useAddFollowUp()
  const form = useSchemaForm(followUpSchemaFor(today), {
    about: 'deal',
    record_id: null,
    kind: 'note',
    description: '',
    follow_up_date: '',
  })
  const { errors } = form.formState
  const deals = useList('deals').data ?? []
  const contacts = useList('contacts').data ?? []
  const choice =
    form.watch('about') === 'deal'
      ? { label: 'Deal', placeholder: 'Choose a deal', options: deals }
      : { label: 'Contact', placeholder: 'Choose a contact', options: contacts }
  return (
    <FormDialog
      title="Add follow-up"
      saveLabel="Save follow-up"
      form={form}
      onSave={async ({ about, record_id, ...activity }) => {
        const owner = about === 'deal' ? { deal_id: record_id } : { contact_id: record_id }
        await save.mutateAsync({ ...activity, done: false, ...owner })
        notify.success('Follow-up added')
      }}
      onClose={onClose}
    >
      <ChoiceField
        label="Related to"
        options={ABOUT}
        field={form.register('about', { onChange: () => form.resetField('record_id') })}
      />
      <ComboboxField
        form={form}
        name="record_id"
        label={choice.label}
        required
        options={choice.options.toSorted((a, b) => a.name.localeCompare(b.name, 'en'))}
        placeholder={choice.placeholder}
      />
      <ChoiceField label="Type" options={LOGGED_KINDS} field={form.register('kind')} />
      <TextArea label="Description" required error={errors.description?.message} {...form.register('description')} />
      <TextField
        label="Follow-up date"
        required
        type="date"
        min={today}
        max={LAST_DATE}
        error={errors.follow_up_date?.message}
        {...form.register('follow_up_date')}
      />
    </FormDialog>
  )
}
