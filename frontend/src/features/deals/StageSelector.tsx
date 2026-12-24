import { useState } from 'react'

import { messageOf } from '@/api/client'
import { useFetchPipeline } from '@/api/queries'
import type { Deal, StageId } from '@/api/types'
import { useMoveDeal } from '@/api/useMoveDeal'
import { notify } from '@/lib/notify'
import { topDealOf } from '@/lib/rules'
import { Button } from '@/components/Button/Button'
import { ChevronDown, ICON_SIZE } from '@/components/icons'
import { LostReasonDialog } from '@/components/LostReasonDialog/LostReasonDialog'
import { MoveMenu } from '@/components/Menu/MoveMenu'

interface Destination {
  stage: StageId
  lostReason?: string | null
}

/** Moves a deal to the top of another stage, with the same rules as the pipeline. */
export function StageSelector({ deal }: { deal: Deal }) {
  const [losing, setLosing] = useState(false)
  const moveToTop = useMoveToTop(deal)
  return (
    <>
      <MoveMenu
        stage={deal.stage}
        onMove={(stage) => (stage === 'lost' ? setLosing(true) : void moveToTop({ stage }))}
        trigger={
          <Button look="primary">
            Move to
            <ChevronDown size={ICON_SIZE.inline} aria-hidden />
          </Button>
        }
      />
      {losing && (
        <LostReasonDialog
          dealName={deal.name}
          onConfirm={(lostReason) => void moveToTop({ stage: 'lost', lostReason })}
          onClose={() => setLosing(false)}
        />
      )}
    </>
  )
}

function useMoveToTop(deal: Deal) {
  const fetchPipeline = useFetchPipeline()
  const moveDeal = useMoveDeal()
  return async ({ stage, lostReason }: Destination) => {
    try {
      const top = topDealOf(await fetchPipeline(), stage)
      moveDeal({ deal, stage, beforeId: top?.id ?? null, lostReason })
    } catch (error) {
      notify.error(`${deal.name} was not moved. ${messageOf(error)}`)
    }
  }
}
