import type { Pipeline, StageId } from '../../api/types'
import { STAGE_IDS } from '../../lib/rules'

/** The order of the cards in each column, by deal id. */
export type Lanes = Record<StageId, number[]>

export const lanesOf = (board: Pipeline) =>
  Object.fromEntries(board.columns.map(({ stage, deals }) => [stage, deals.map(({ id }) => id)])) as Lanes

export const stageOf = (lanes: Lanes, id: number) => STAGE_IDS.find((stage) => lanes[stage].includes(id))

/** The lanes with a card taken out and put at a place in a column. */
export function place(lanes: Lanes, id: number, stage: StageId, index: number): Lanes {
  const from = stageOf(lanes, id)
  const next = { ...lanes }
  if (from) next[from] = lanes[from].filter((other) => other !== id)
  next[stage] = [...next[stage].slice(0, index), id, ...next[stage].slice(index)]
  return next
}

/** The card just below, which is how the API is told where a card goes. */
export const cardBelow = (lanes: Lanes, id: number) => {
  const stage = stageOf(lanes, id)
  return stage ? (lanes[stage][lanes[stage].indexOf(id) + 1] ?? null) : null
}
