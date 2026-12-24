import type { Activity, Contact, Deal, Meta, Organization, Pipeline } from '@/api/types'
import { STAGE_IDS, STAGE_NAMES, totalsOf } from '@/lib/rules'

export const TODAY = '2026-12-22'

const PROBABILITIES = [10, 20, 40, 70, 100, 0]

export const META: Meta = {
  today: TODAY,
  stages: STAGE_IDS.map((id, index) => ({
    id,
    name: STAGE_NAMES[id],
    probability: PROBABILITIES[index],
    open: index < 4,
  })),
  counts: { overdue_follow_ups: 0, late_deals: 0, deals: 2, organizations: 2, contacts: 2 },
}

export function deal(id: number, values: Partial<Deal> = {}): Deal {
  const stage = values.stage ?? 'new'
  const probability = values.probability ?? PROBABILITIES[STAGE_IDS.indexOf(stage)]
  const value_cents = values.value_cents ?? 100_000
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: 'Northwind',
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value_cents,
    probability,
    expected_cents: (value_cents * probability) / 100,
    close_date: '2027-01-21',
    position: 0,
    furthest_stage: 'new',
    ...values,
  }
}

export function board(deals: Deal[]): Pipeline {
  const columns = STAGE_IDS.map((stage) => {
    const found = deals.filter((item) => item.stage === stage)
    return { stage, deals: found, ...totalsOf(found) }
  })
  return { columns, totals: totalsOf(deals.filter(({ stage }) => stage !== 'won' && stage !== 'lost')) }
}

export const organization = (id: number, name: string): Organization => ({
  id,
  name,
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  deal_count: 0,
  open_deal_count: 0,
  open_value_cents: 0,
})

export const contact = (id: number, values: Partial<Contact> = {}): Contact => ({
  id,
  name: `Contact ${id}`,
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: 'lead',
  main_deal_count: 0,
  ...values,
})

export const activity = (id: number, values: Partial<Activity> = {}): Activity => ({
  id,
  kind: 'note',
  contact_id: null,
  contact_name: null,
  deal_id: null,
  deal_name: null,
  description: `Activity ${id}`,
  occurred_at: '2026-12-21T09:30:00',
  follow_up_date: null,
  done: false,
  from_stage: null,
  to_stage: null,
  lost_reason: null,
  ...values,
})
