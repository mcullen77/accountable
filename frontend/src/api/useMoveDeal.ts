import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { toast } from 'sonner'
import { moveOnBoard, STAGE_NAMES } from '../lib/rules'
import { api, messageOf } from './client'
import { pipelineQuery, refreshAfterChange, useMeta } from './queries'
import type { Deal, DealDetail, Pipeline, StageId } from './types'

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
      if (stage !== deal.stage) toast.success(`${deal.name} moved to ${STAGE_NAMES[stage]}`)
    },
    onError: (error, { deal, boardBefore }) => {
      // With other moves waiting, the refresh after the last one puts everything right instead
      if (boardBefore && client.isMutating(MOVE) === 1) client.setQueryData(BOARD, boardBefore)
      toast.error(`${deal.name} was not moved. ${messageOf(error)}`)
    },
    onSettled: () => {
      if (client.isMutating(MOVE) === 1) void refreshAfterChange(client)
    },
  })
  return useCallback(
    (move: Move) => {
      // Not reverting, because that would happen later and undo the change made here
      void client.cancelQueries({ queryKey: BOARD }, { revert: false })
      const boardBefore = client.getQueryData<Pipeline>(BOARD)
      if (boardBefore) {
        const change = { id: move.deal.id, stage: move.stage, beforeId: move.beforeId }
        client.setQueryData(BOARD, moveOnBoard(boardBefore, change, stages))
      }
      mutate({ ...move, boardBefore })
    },
    [client, mutate, stages],
  )
}
