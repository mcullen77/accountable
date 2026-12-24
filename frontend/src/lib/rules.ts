// The business rules the screens also need, so changes show at once. The backend is the authority: see backend/rules.py.
import type {
  Activity,
  ContactStatus,
  Deal,
  Pipeline,
  PipelineColumn,
  RecordKind,
  Stage,
  StageId,
  Totals,
} from '@/api/types'

export const FULL_PERCENT = 100

export const STAGE_NAMES: Record<StageId, string> = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}
export const STAGE_IDS = Object.keys(STAGE_NAMES) as StageId[]

export const STATUS_NAMES: Record<ContactStatus, string> = {
  lead: 'Lead',
  qualified: 'Qualified',
  customer: 'Customer',
}
export const STATUS_IDS = Object.keys(STATUS_NAMES) as ContactStatus[]

/** What one record of each kind is called. */
export const RECORD_NOUNS: Record<RecordKind, string> = {
  organizations: 'organization',
  contacts: 'contact',
  deals: 'deal',
}

export const isOpen = (stage: StageId) => stage !== 'won' && stage !== 'lost'

export const isLate = (deal: Pick<Deal, 'stage' | 'close_date'>, today: string) =>
  isOpen(deal.stage) && deal.close_date < today

export type FollowUpState = 'none' | 'done' | 'overdue' | 'upcoming'

export function followUpState(activity: Pick<Activity, 'follow_up_date' | 'done'>, today: string): FollowUpState {
  if (!activity.follow_up_date) return 'none'
  if (activity.done) return 'done'
  return activity.follow_up_date < today ? 'overdue' : 'upcoming'
}

export const usualProbability = (stages: Stage[], stage: StageId) =>
  stages.find(({ id }) => id === stage)?.probability ?? 0

export const totalsOf = (deals: Deal[]): Totals => ({
  count: deals.length,
  value_cents: deals.reduce((sum, deal) => sum + deal.value_cents, 0),
  expected_cents: deals.reduce((sum, deal) => sum + deal.expected_cents, 0),
})

export const topDealOf = (board: Pipeline, stage: StageId): Deal | undefined =>
  board.columns.find((column) => column.stage === stage)?.deals[0]

export interface BoardMove {
  id: number
  stage: StageId
  /** The card to place it above, or null for the bottom of the column */
  beforeId: number | null
  /** What the deal takes if its stage changes */
  usualProbability: number
}

/** The board after a move, with every total worked out again. */
export function moveOnBoard(board: Pipeline, move: BoardMove): Pipeline {
  const deal = board.columns.flatMap((column) => column.deals).find(({ id }) => id === move.id)
  if (!deal) return board
  const moved = withStage(deal, move)
  const columns = board.columns.map((column) => {
    const rest = column.deals.filter(({ id }) => id !== move.id)
    if (column.stage === move.stage)
      return columnOf(column.stage, insertBefore(rest, { deal: moved, beforeId: move.beforeId }))
    return rest.length === column.deals.length ? column : columnOf(column.stage, rest)
  })
  const open = columns.filter(({ stage }) => isOpen(stage)).flatMap(({ deals }) => deals)
  return { columns, totals: totalsOf(open) }
}

const columnOf = (stage: StageId, deals: Deal[]): PipelineColumn => ({ stage, deals, ...totalsOf(deals) })

function withStage(deal: Deal, { stage, usualProbability }: BoardMove): Deal {
  const probability = deal.stage === stage ? deal.probability : usualProbability
  return { ...deal, stage, probability, expected_cents: Math.floor((deal.value_cents * probability) / FULL_PERCENT) }
}

function insertBefore(deals: Deal[], { deal, beforeId }: { deal: Deal; beforeId: number | null }) {
  const place = deals.findIndex(({ id }) => id === beforeId)
  return place < 0 ? [...deals, deal] : deals.toSpliced(place, 0, deal)
}
