import { useToday } from '@/api/queries'
import type { Deal } from '@/api/types'
import { money, shortDate } from '@/lib/format'
import { isLate } from '@/lib/rules'
import { LateBadge, StageBadge } from '@/components/Badges/Badges'
import { RecordLink } from '@/components/RecordLink/RecordLink'
import styles from './DealRows.module.css'

/** Deals as the rows of a LinkedPanel. */
export function DealRows({ deals }: { deals: Deal[] }) {
  const today = useToday()
  if (!deals.length) return <li className="soft">No deals.</li>
  return deals.map((deal) => (
    <li key={deal.id}>
      <RecordLink kind="deals" id={deal.id} name={deal.name} />
      <span className={styles.figures}>
        <StageBadge stage={deal.stage} />
        <span className="mono">{money(deal.value_cents)}</span>
        <span>
          {isLate(deal, today) && <LateBadge />} <span className="mono">{shortDate(deal.close_date)}</span>
        </span>
      </span>
    </li>
  ))
}
