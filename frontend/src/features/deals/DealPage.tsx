import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { toast } from 'sonner'
import { messageOf } from '../../api/client'
import { pipelineQuery, recordQuery, useToday } from '../../api/queries'
import type { DealDetail, StageId } from '../../api/types'
import { useMoveDeal } from '../../api/useMoveDeal'
import { LateBadge, StageBadge } from '../../components/Badges'
import { Button } from '../../components/Button'
import { LostReasonDialog } from '../../components/LostReasonDialog'
import { MoveMenu } from '../../components/Menu'
import { OrganizationLink, RecordLink } from '../../components/RecordLink'
import { RecordPage } from '../../components/RecordPage'
import { Timeline } from '../../components/Timeline'
import { money, percent, shortDate } from '../../lib/format'
import { isLate } from '../../lib/rules'
import { DealForm } from './DealForm'

export function DealPage() {
  const id = Number(useParams().id)
  const today = useToday()
  const query = useQuery(recordQuery('deals', id))
  return (
    <RecordPage
      kind="deals"
      query={query}
      details={(deal) => [
        ['Stage', <StageBadge stage={deal.stage} />],
        ...(deal.stage === 'lost' ? [['Reason it was lost', deal.lost_reason ?? 'No reason given'] as [string, string]] : []),
        ['Value', <span className="mono">{money(deal.value_cents)}</span>],
        ['Probability of close', <span className="mono">{percent(deal.probability)}</span>],
        ['Expected revenue', <span className="mono">{money(deal.expected_cents)}</span>],
        [
          'Close date',
          <>
            <span className="mono">{shortDate(deal.close_date)}</span> {isLate(deal, today) && <LateBadge />}
          </>,
        ],
        ['Organization', <OrganizationLink record={deal} />],
        ['Main contact', <RecordLink kind="contacts" id={deal.main_contact_id} name={deal.main_contact_name} />],
      ]}
      buttons={(deal) => <StageSelector deal={deal} />}
      form={(deal, onClose) => <DealForm deal={deal} onClose={onClose} />}
    >
      {() => <Timeline kind="deals" id={id} owner={{ deal_id: id }} />}
    </RecordPage>
  )
}

/** Moves the deal to the top of another stage, with the same rules as the pipeline. */
function StageSelector({ deal }: { deal: DealDetail }) {
  const client = useQueryClient()
  const moveDeal = useMoveDeal()
  const [losing, setLosing] = useState(false)
  const moveTo = async (stage: StageId, lostReason?: string | null) => {
    try {
      const board = await client.fetchQuery(pipelineQuery)
      const top = board.columns.find((column) => column.stage === stage)?.deals[0]
      moveDeal({ deal, stage, beforeId: top?.id ?? null, lostReason })
    } catch (error) {
      toast.error(`${deal.name} was not moved. ${messageOf(error)}`)
    }
  }
  return (
    <>
      <MoveMenu
        stage={deal.stage}
        onMove={(stage) => (stage === 'lost' ? setLosing(true) : void moveTo(stage))}
        trigger={
          <Button look="primary">
            Move to
            <ChevronDown size={15} aria-hidden />
          </Button>
        }
      />
      {losing && (
        <LostReasonDialog
          dealName={deal.name}
          onConfirm={(reason) => void moveTo('lost', reason)}
          onClose={() => setLosing(false)}
        />
      )}
    </>
  )
}
