// The business rules the screens also need, so changes show at once. The backend is the authority: see backend/rules.py.
import type { Activity, ContactStatus, Deal, Pipeline, Stage, StageId, Totals } from '../api/types'

export const STAGE_NAMES: Record<StageId, string> = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}
export const STAGE_IDS = Object.keys(STAGE_NAMES) as StageId[]

export const STATUS_NAMES: Record<ContactStatus, string> = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' }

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

/** The board after a move, with every total worked out again. */
export function moveOnBoard(
  board: Pipeline,
  move: { id: number; stage: StageId; beforeId: number | null },
  stages: Stage[],
): Pipeline {
  const deal = board.columns.flatMap((column) => column.deals).find(({ id }) => id === move.id)
  if (!deal) return board
  const probability = deal.stage === move.stage ? deal.probability : usualProbability(stages, move.stage)
  const moved = {
    ...deal,
    stage: move.stage,
    probability,
    expected_cents: Math.floor((deal.value_cents * probability) / 100),
  }
  const columns = board.columns.map((column) => {
    const rest = column.deals.filter(({ id }) => id !== move.id)
    if (column.stage === move.stage) {
      const place = rest.findIndex(({ id }) => id === move.beforeId)
      rest.splice(place < 0 ? rest.length : place, 0, moved)
    } else if (rest.length === column.deals.length) {
      return column
    }
    return { stage: column.stage, deals: rest, ...totalsOf(rest) }
  })
  const open = columns.filter(({ stage }) => isOpen(stage)).flatMap(({ deals }) => deals)
  return { columns, totals: totalsOf(open) }
}
