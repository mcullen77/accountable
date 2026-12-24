import type { Pipeline, StageId } from '@/api/types'
import { STAGE_IDS, STAGE_NAMES } from '@/lib/rules'

/** The order of the cards in each column, by deal id. */
export type Lanes = Record<StageId, number[]>

/** Where to put a card. */
export interface Spot {
  id: number
  stage: StageId
  index: number
}

export const lanesOf = (board: Pipeline) =>
  Object.fromEntries(board.columns.map(({ stage, deals }) => [stage, deals.map(({ id }) => id)])) as Lanes

export const stageOf = (lanes: Lanes, id: number) => STAGE_IDS.find((stage) => lanes[stage].includes(id))

/** The lanes with a card taken out and put at a place in a column. */
export function place(lanes: Lanes, { id, stage, index }: Spot): Lanes {
  const from = stageOf(lanes, id)
  const next = { ...lanes }
  if (from) next[from] = lanes[from].filter((other) => other !== id)
  next[stage] = next[stage].toSpliced(index, 0, id)
  return next
}

/** The card just below, which is how the API is told where a card goes. */
export const cardBelow = (lanes: Lanes, id: number) => {
  const stage = stageOf(lanes, id)
  return stage ? (lanes[stage][lanes[stage].indexOf(id) + 1] ?? null) : null
}

/** "Proposal, place 2 of 5" */
export function describePlace(lanes: Lanes, id: number) {
  const stage = stageOf(lanes, id)!
  return `${STAGE_NAMES[stage]}, place ${lanes[stage].indexOf(id) + 1} of ${lanes[stage].length}`
}
