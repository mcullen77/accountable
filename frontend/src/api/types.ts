// The shapes the backend's API returns and accepts. See backend/models.py.

export type StageId = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type ContactStatus = 'lead' | 'qualified' | 'customer'
export type LoggedKind = 'note' | 'call' | 'email'
export type RecordKind = 'organizations' | 'contacts' | 'deals'

export interface Stage {
  id: StageId
  name: string
  probability: number
  open: boolean
}

export interface Meta {
  today: string
  stages: Stage[]
  counts: { overdue_follow_ups: number; late_deals: number; deals: number; organizations: number; contacts: number }
}

export interface Deal {
  id: number
  name: string
  organization_id: number | null
  organization_name: string | null
  main_contact_id: number | null
  main_contact_name: string | null
  stage: StageId
  value_cents: number
  probability: number
  expected_cents: number
  close_date: string
  position: number
  furthest_stage: StageId
}

export interface DealDetail extends Deal {
  lost_reason: string | null
}

export interface Contact {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  organization_name: string | null
  status: ContactStatus
  main_deal_count: number
}

export interface ContactDetail extends Contact {
  deals: Deal[]
}

export interface Organization {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contact_count: number
  deal_count: number
  open_deal_count: number
  open_value_cents: number
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[]
  deals: Deal[]
}

export interface Activity {
  id: number
  kind: LoggedKind | 'stage_change'
  contact_id: number | null
  contact_name: string | null
  deal_id: number | null
  deal_name: string | null
  description: string | null
  occurred_at: string
  follow_up_date: string | null
  done: boolean
  from_stage: StageId | null
  to_stage: StageId | null
  lost_reason: string | null
}

export interface Totals {
  count: number
  value_cents: number
  expected_cents: number
}

export interface PipelineColumn extends Totals {
  stage: StageId
  deals: Deal[]
}

export interface Pipeline {
  columns: PipelineColumn[]
  totals: Totals
}

export interface Month {
  month: string
  revenue_cents: number
  count: number
}

export interface FunnelStep {
  stage: StageId
  count: number
  value_cents: number
  percent: number
}

export interface Dashboard {
  months: Month[]
  revenue_won_cents: number
  deals_won: number
  open: Totals & { late_count: number }
  stages: (Totals & { stage: StageId; late_count: number })[]
  funnel: FunnelStep[]
  overdue: Activity[]
  upcoming: Activity[]
  recent: Activity[]
}

export interface SearchResults {
  organizations: { id: number; name: string; industry: string | null }[]
  contacts: { id: number; name: string; status: ContactStatus; organization_name: string | null }[]
  deals: { id: number; name: string; stage: StageId; value_cents: number }[]
}

export interface DeleteImpact {
  organizations: { contacts: number; deals: number }
  contacts: { deals: number; activities: number }
  deals: { activities: number; stage_changes: number }
}

export interface OrganizationInput {
  name: string
  website: string | null
  industry: string | null
  notes: string | null
}

export interface ContactInput {
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  status: ContactStatus
}

export interface DealInput {
  name: string
  organization_id: number
  main_contact_id: number | null
  stage: StageId
  value_cents: number
  probability: number
  close_date: string
  lost_reason: string | null
}

export interface ActivityInput {
  kind: LoggedKind
  description: string
  /** Now, if left out */
  occurred_at?: string
  follow_up_date: string | null
  done: boolean
}
