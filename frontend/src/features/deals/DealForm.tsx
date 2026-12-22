import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { listQuery, useMeta, useSaveRecord } from '../../api/queries'
import type { Deal, StageId } from '../../api/types'
import { Combobox } from '../../components/Combobox'
import { Pair, SelectField, TextArea, TextField, Warning } from '../../components/Field'
import { FormDialog } from '../../components/FormDialog'
import { addDays } from '../../lib/format'
import { isOpen, STAGE_IDS, STAGE_NAMES, usualProbability } from '../../lib/rules'
import { type dealSchema, dealSchemaFor } from '../../lib/schemas'

const STAGES = STAGE_IDS.map((value) => ({ value, name: STAGE_NAMES[value] }))

interface Props {
  deal?: Deal
  /** Chosen for a new deal */
  organizationId?: number
  stage?: StageId
  onClose: () => void
}

export function DealForm({ deal, organizationId, stage: startStage = 'new', onClose }: Props) {
  const { today, stages } = useMeta()
  const save = useSaveRecord('deals', deal?.id)
  const { data: organizations = [] } = useQuery(listQuery('organizations'))
  const { data: contacts = [] } = useQuery(listQuery('contacts'))

  /** Whether choosing this stage would close the deal, or move it between Won and Lost. */
  const closesNow = (stage: StageId) => !isOpen(stage) && stage !== deal?.stage
  /** The deal's own date while its stage is unchanged, today for Won and Lost, or 30 days ahead for a new deal. */
  const suggestedClose = (stage: StageId) => {
    if (closesNow(stage)) return today
    return deal?.close_date ?? addDays(today, 30)
  }
  const suggestedProbability = (stage: StageId) =>
    deal?.stage === stage ? deal.probability : usualProbability(stages, stage)

  const firstStage = deal?.stage ?? startStage
  const suggested = useRef(suggestedClose(firstStage))
  const form = useForm<z.input<typeof dealSchema>, unknown, z.output<typeof dealSchema>>({
    resolver: zodResolver(dealSchemaFor(today, deal)),
    mode: 'onTouched',
    defaultValues: {
      name: deal?.name ?? '',
      organization_id: deal?.organization_id ?? organizationId ?? null,
      main_contact_id: deal?.main_contact_id ?? null,
      stage: firstStage,
      value_cents: deal ? String(deal.value_cents / 100) : '',
      probability: String(suggestedProbability(firstStage)),
      close_date: suggested.current,
      lost_reason: '',
    },
  })
  const { errors } = form.formState
  const [chosenOrganization, stage] = form.watch(['organization_id', 'stage'])

  const onStageChange = (next: StageId) => {
    form.setValue('probability', String(suggestedProbability(next)), { shouldValidate: true })
    const close = suggestedClose(next)
    // A typed date is kept, unless the deal is being moved to Won or Lost, which start from today.
    if (closesNow(next) || form.getValues('close_date') === suggested.current) {
      form.setValue('close_date', close, { shouldValidate: true })
    }
    suggested.current = close
    // The same date can be right for one stage and wrong for another
    void form.trigger('close_date')
  }
  const onOrganizationChange = (id: number | null) => {
    form.setValue('main_contact_id', deal && id === deal.organization_id ? deal.main_contact_id : null)
  }
  const losesContact = deal?.main_contact_id && chosenOrganization !== deal.organization_id

  return (
    <FormDialog
      title={deal ? 'Edit deal' : 'New deal'}
      saveLabel="Save deal"
      form={form}
      onSave={async (values) => {
        await save.mutateAsync(values)
        toast.success('Deal saved')
      }}
      onClose={onClose}
    >
      <TextField label="Name" required error={errors.name?.message} {...form.register('name')} />
      <Controller
        control={form.control}
        name="organization_id"
        render={({ field, fieldState }) => (
          <Combobox
            label="Organization"
            required
            options={organizations}
            placeholder={deal && !deal.organization_id ? 'No organization' : 'Choose an organization'}
            error={fieldState.error?.message}
            {...field}
            onChange={(id) => {
              field.onChange(id)
              onOrganizationChange(id)
            }}
          />
        )}
      />
      {losesContact && (
        <Warning>Changing the organization will remove {deal.main_contact_name} as main contact.</Warning>
      )}
      <Controller
        control={form.control}
        name="main_contact_id"
        render={({ field, fieldState }) => (
          <Combobox
            label="Main contact"
            options={contacts.filter((contact) => chosenOrganization !== null && contact.organization_id === chosenOrganization)}
            placeholder="No main contact"
            none="No main contact"
            error={fieldState.error?.message}
            hint={chosenOrganization === null ? 'Choose an organization first' : undefined}
            {...field}
            disabled={chosenOrganization === null}
          />
        )}
      />
      <Pair>
        <SelectField
          label="Stage"
          options={STAGES}
          error={errors.stage?.message}
          {...form.register('stage', { onChange: (event) => onStageChange(event.target.value) })}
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
          min={isOpen(stage) ? today : undefined}
          max={isOpen(stage) ? '9999-12-31' : today}
          error={errors.close_date?.message}
          {...form.register('close_date')}
        />
      </Pair>
      {deal && stage === 'lost' && deal.stage !== 'lost' && (
        <TextArea label="Reason it was lost" hint="Optional" error={errors.lost_reason?.message} {...form.register('lost_reason')} />
      )}
    </FormDialog>
  )
}
