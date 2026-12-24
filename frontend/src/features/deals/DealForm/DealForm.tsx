import { useSaveRecord } from '@/api/mutations'
import { useList, useToday } from '@/api/queries'
import type { Deal, StageId } from '@/api/types'
import { LAST_DATE } from '@/lib/format'
import { notify } from '@/lib/notify'
import { isOpen, STAGE_IDS, STAGE_NAMES } from '@/lib/rules'
import { ComboboxField } from '@/components/Form/ComboboxField'
import { Pair, SelectField, TextArea, TextField, Warning } from '@/components/Form/Field'
import { FormDialog } from '@/components/Form/FormDialog'
import { type DealStart, useDealForm } from './useDealForm'

const STAGES = STAGE_IDS.map((value) => ({ value, name: STAGE_NAMES[value] }))

type DealFormState = ReturnType<typeof useDealForm>

interface Props extends DealStart {
  onClose: () => void
}

export function DealForm({ onClose, ...start }: Props) {
  const { deal } = start
  const save = useSaveRecord('deals', deal?.id)
  const state = useDealForm(start)
  const { form } = state
  const { errors } = form.formState
  const losesNow = deal && deal.stage !== 'lost' && form.watch('stage') === 'lost'
  return (
    <FormDialog
      title={deal ? 'Edit deal' : 'New deal'}
      saveLabel="Save deal"
      form={form}
      onSave={async (values) => {
        await save.mutateAsync(values)
        notify.success('Deal saved')
      }}
      onClose={onClose}
    >
      <TextField label="Name" required error={errors.name?.message} {...form.register('name')} />
      <LinkFields deal={deal} state={state} />
      <FigureFields state={state} />
      {losesNow && (
        <TextArea
          label="Reason it was lost"
          hint="Optional"
          error={errors.lost_reason?.message}
          {...form.register('lost_reason')}
        />
      )}
    </FormDialog>
  )
}

/** The deal's organization, and a main contact from it. */
function LinkFields({ deal, state: { form, onOrganizationChange } }: { deal?: Deal; state: DealFormState }) {
  const { data: organizations = [] } = useList('organizations')
  const { data: contacts = [] } = useList('contacts')
  const chosen = form.watch('organization_id')
  const losesContact = deal?.main_contact_id && chosen !== deal.organization_id
  return (
    <>
      <ComboboxField
        form={form}
        name="organization_id"
        label="Organization"
        required
        options={organizations}
        placeholder={deal && !deal.organization_id ? 'No organization' : 'Choose an organization'}
        onChosen={onOrganizationChange}
      />
      {losesContact && (
        <Warning>Changing the organization will remove {deal.main_contact_name} as main contact.</Warning>
      )}
      <ComboboxField
        form={form}
        name="main_contact_id"
        label="Main contact"
        options={contacts.filter((contact) => chosen !== null && contact.organization_id === chosen)}
        placeholder="No main contact"
        none="No main contact"
        hint={chosen === null ? 'Choose an organization first' : undefined}
        disabled={chosen === null}
      />
    </>
  )
}

function FigureFields({ state: { form, onStageChange } }: { state: DealFormState }) {
  const today = useToday()
  const { errors } = form.formState
  const dates = isOpen(form.watch('stage')) ? { min: today, max: LAST_DATE } : { max: today }
  return (
    <Pair>
      <SelectField
        label="Stage"
        options={STAGES}
        error={errors.stage?.message}
        {...form.register('stage', { onChange: (event) => onStageChange(event.target.value as StageId) })}
      />
      <TextField
        label="Probability of close"
        suffix="%"
        inputMode="numeric"
        error={errors.probability?.message}
        {...form.register('probability')}
      />
      <TextField
        label="Value in US dollars"
        required
        prefix="$"
        inputMode="numeric"
        error={errors.value_cents?.message}
        {...form.register('value_cents')}
      />
      <TextField
        label="Close date"
        required
        type="date"
        {...dates}
        error={errors.close_date?.message}
        {...form.register('close_date')}
      />
    </Pair>
  )
}
