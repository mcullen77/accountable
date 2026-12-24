import type { StageId } from '@/api/types'
import { STAGE_IDS } from '@/lib/rules'
import { type Lanes, place, stageOf } from './lanes'

export interface Step {
  lanes: Lanes
  /** What the card takes the place of, for drawing it there: another card, or an empty column */
  target: number | StageId
}

interface Press {
  /** The card that is picked up */
  id: number
  key: string
}

/** How far each arrow key goes, along a column or across to another. */
const ALONG: Record<string, number> = { ArrowUp: -1, ArrowDown: 1 }
const ACROSS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 }

/**
 * Where an arrow key takes a card. Up and down move it past one card in its column. Left and right
 * move it to the next column at the same height, or to the end of a shorter one. Null at an edge.
 */
export function moveByKey(lanes: Lanes, { id, key }: Press): Step | null {
  if (key in ALONG) return moveAlong(lanes, { id, by: ALONG[key] })
  if (key in ACROSS) return moveAcross(lanes, { id, by: ACROSS[key] })
  return null
}

function moveAlong(lanes: Lanes, { id, by }: { id: number; by: number }): Step | null {
  const stage = stageOf(lanes, id)
  if (!stage) return null
  const index = lanes[stage].indexOf(id) + by
  const target = lanes[stage][index]
  return target === undefined ? null : { lanes: place(lanes, { id, stage, index }), target }
}

function moveAcross(lanes: Lanes, { id, by }: { id: number; by: number }): Step | null {
  const from = stageOf(lanes, id)
  const stage = from && STAGE_IDS[STAGE_IDS.indexOf(from) + by]
  if (!stage) return null
  const index = Math.min(lanes[from].indexOf(id), lanes[stage].length)
  return { lanes: place(lanes, { id, stage, index }), target: lanes[stage][index] ?? lanes[stage].at(-1) ?? stage }
}
