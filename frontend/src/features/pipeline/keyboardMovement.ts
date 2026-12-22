import type { StageId } from '../../api/types'
import { STAGE_IDS } from '../../lib/rules'
import { type Lanes, place, stageOf } from './lanes'

export interface Step {
  lanes: Lanes
  /** What the card takes the place of, for drawing it there: another card, or an empty column */
  target: number | StageId
}

/**
 * Where an arrow key takes a card. Up and down move it past one card in its column. Left and right
 * move it to the next column at the same height, or to the end of a shorter one. Null at an edge.
 */
export function moveByKey(lanes: Lanes, id: number, key: string): Step | null {
  const stage = stageOf(lanes, id)
  if (!stage) return null
  const index = lanes[stage].indexOf(id)
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const next = index + (key === 'ArrowUp' ? -1 : 1)
    const target = lanes[stage][next]
    return target === undefined ? null : { lanes: place(lanes, id, stage, next), target }
  }
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const to = STAGE_IDS[STAGE_IDS.indexOf(stage) + (key === 'ArrowLeft' ? -1 : 1)]
    if (!to) return null
    const next = Math.min(index, lanes[to].length)
    return { lanes: place(lanes, id, to, next), target: lanes[to][next] ?? lanes[to].at(-1) ?? to }
  }
  return null
}
