import { useParams } from 'react-router'

import { useRecord, useToday } from '@/api/queries'
import type { DealDetail } from '@/api/types'
import { money, percent, shortDate } from '@/lib/format'
import { isLate } from '@/lib/rules'
import { LateBadge, StageBadge } from '@/components/Badges/Badges'
import { OrganizationLink, RecordLink } from '@/components/RecordLink/RecordLink'
import type { Detail } from '@/components/RecordPage/DetailsPanel'
import { RecordPage } from '@/components/RecordPage/RecordPage'
import { Timeline } from '@/components/Timeline/Timeline'
import { DealForm } from './DealForm/DealForm'
import { StageSelector } from './StageSelector'

export function DealPage() {
  const id = Number(useParams().id)
  const today = useToday()
  const query = useRecord('deals', id)
  return (
    <RecordPage
      kind="deals"
      query={query}
      details={(deal) => detailsOf(deal, today)}
      buttons={(deal) => <StageSelector deal={deal} />}
      form={(deal, onClose) => <DealForm deal={deal} onClose={onClose} />}
    >
      {() => <Timeline kind="deals" id={id} owner={{ deal_id: id }} />}
    </RecordPage>
  )
}

const detailsOf = (deal: DealDetail, today: string): Detail[] => [
  ['Organization', <OrganizationLink record={deal} />],
  ['Main contact', <RecordLink kind="contacts" id={deal.main_contact_id} name={deal.main_contact_name} />],
  ['Stage', <StageBadge stage={deal.stage} />],
  ...lostReasonOf(deal),
  ['Value', <span className="mono">{money(deal.value_cents)}</span>],
  ['Probability of close', <span className="mono">{percent(deal.probability)}</span>],
  ['Expected revenue', <span className="mono">{money(deal.expected_cents)}</span>],
  [
    'Close date',
    <>
      <span className="mono">{shortDate(deal.close_date)}</span> {isLate(deal, today) && <LateBadge />}
    </>,
  ],
]

const lostReasonOf = ({ stage, lost_reason }: DealDetail): Detail[] =>
  stage === 'lost' ? [['Reason it was lost', lost_reason ?? 'No reason given']] : []
