import { useRef, useState } from 'react'

import { useMeta } from '@/api/queries'
import type { Deal, Meta, StageId } from '@/api/types'
import { useSchemaForm } from '@/lib/form'
import { addDays, CENTS_PER_DOLLAR } from '@/lib/format'
import { isOpen, usualProbability } from '@/lib/rules'
import { dealSchemaFor } from '@/lib/schemas'

const USUAL_DAYS_TO_CLOSE = 30

export interface DealStart {
  /** The deal to edit, or nothing for a new one */
  deal?: Deal
  /** Chosen for a new deal */
  organizationId?: number | null
  stage?: StageId
}

/** What the form suggests for a deal at each stage. */
function suggestionsFor(deal: Deal | undefined, { today, stages }: Meta) {
  /** Whether choosing this stage would close the deal, or move it between Won and Lost. */
  const closesNow = (stage: StageId) => !isOpen(stage) && stage !== deal?.stage
  return {
    closesNow,
    /** The deal's own date while its stage is unchanged, today for Won and Lost, or 30 days ahead for a new deal. */
    closeDate: (stage: StageId) =>
      closesNow(stage) ? today : (deal?.close_date ?? addDays(today, USUAL_DAYS_TO_CLOSE)),
    probability: (stage: StageId) => String(deal?.stage === stage ? deal.probability : usualProbability(stages, stage)),
  }
}

const savedValues = (deal: Deal) => ({
  name: deal.name,
  organization_id: deal.organization_id,
  main_contact_id: deal.main_contact_id,
  value_cents: String(deal.value_cents / CENTS_PER_DOLLAR),
})

const blankValues = (organizationId: number | null) => ({
  name: '',
  organization_id: organizationId,
  main_contact_id: null,
  value_cents: '',
})

/** The deal form's values, and how choosing a stage or an organization changes the others. */
export function useDealForm({ deal, organizationId = null, stage: startStage = 'new' }: DealStart) {
  const meta = useMeta()
  const suggest = suggestionsFor(deal, meta)
  const firstStage = deal?.stage ?? startStage
  const [firstClose] = useState(() => suggest.closeDate(firstStage))
  const suggestedClose = useRef(firstClose)
  const form = useSchemaForm(dealSchemaFor(meta.today, deal), {
    ...(deal ? savedValues(deal) : blankValues(organizationId)),
    stage: firstStage,
    probability: suggest.probability(firstStage),
    close_date: firstClose,
    lost_reason: '',
  })

  const onStageChange = (next: StageId) => {
    form.setValue('probability', suggest.probability(next), { shouldValidate: true })
    const close = suggest.closeDate(next)
    // A typed date is kept, unless the deal is being moved to Won or Lost, which start from today.
    if (suggest.closesNow(next) || form.getValues('close_date') === suggestedClose.current) {
      form.setValue('close_date', close, { shouldValidate: true })
    }
    suggestedClose.current = close
    // The same date can be right for one stage and wrong for another
    void form.trigger('close_date')
  }
  const onOrganizationChange = (id: number | null) => {
    form.setValue('main_contact_id', deal && id === deal.organization_id ? deal.main_contact_id : null)
  }
  return { form, onStageChange, onOrganizationChange }
}
