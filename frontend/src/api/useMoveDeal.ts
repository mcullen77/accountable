import { useCallback } from 'react'

import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'

import { notify } from '@/lib/notify'
import { moveOnBoard, STAGE_NAMES, usualProbability } from '@/lib/rules'
import { api, messageOf } from './client'
import { refreshAfterChange } from './mutations'
import { pipelineQuery, useMeta } from './queries'
import type { Deal, DealDetail, Pipeline, Stage, StageId } from './types'

export interface Move {
  deal: Pick<Deal, 'id' | 'name' | 'stage'>
  stage: StageId
  /** The card to place it above, or null for the bottom of the column */
  beforeId: number | null
  lostReason?: string | null
}

const MOVE = { mutationKey: ['move-deal'] }
const BOARD = pipelineQuery.queryKey

/**
 * Move a deal, showing the change at once and undoing it if the save fails.
 * Moves are sent one at a time, and the page refreshes only after the last one.
 */
export function useMoveDeal() {
  const client = useQueryClient()
  const { stages } = useMeta()
  const { mutate } = useMutation({
    ...MOVE,
    scope: { id: 'move-deal' },
    mutationFn: ({ deal, stage, beforeId, lostReason }: Move & { boardBefore?: Pipeline }) =>
      api<DealDetail>(`/deals/${deal.id}/move`, {
        method: 'POST',
        body: { stage, before_deal_id: beforeId, lost_reason: lostReason ?? null },
      }),
    onSuccess: (_moved, { deal, stage }) => {
      if (stage !== deal.stage) notify.success(`${deal.name} moved to ${STAGE_NAMES[stage]}`)
    },
    onError: (error, { deal, boardBefore }) => {
      // With other moves waiting, the refresh after the last one puts everything right instead
      if (boardBefore && client.isMutating(MOVE) === 1) client.setQueryData(BOARD, boardBefore)
      notify.error(`${deal.name} was not moved. ${messageOf(error)}`)
    },
    onSettled: () => {
      if (client.isMutating(MOVE) === 1) void refreshAfterChange(client)
    },
  })
  return useCallback(
    (move: Move) => mutate({ ...move, boardBefore: showMove(client, { move, stages }) }),
    [client, mutate, stages],
  )
}

/** Show a move on the board before it is saved. Returns the board as it was, to undo it. */
function showMove(client: QueryClient, { move, stages }: { move: Move; stages: Stage[] }) {
  // Not reverting, because that would happen later and undo the change made here
  void client.cancelQueries({ queryKey: BOARD }, { revert: false })
  const boardBefore = client.getQueryData<Pipeline>(BOARD)
  if (!boardBefore) return undefined
  const { deal, stage, beforeId } = move
  const change = { id: deal.id, stage, beforeId, usualProbability: usualProbability(stages, stage) }
  client.setQueryData(BOARD, moveOnBoard(boardBefore, change))
  return boardBefore
}
