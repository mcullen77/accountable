import { messageOf } from '@/api/client'
import { useDeleteRecord } from '@/api/mutations'
import { useDeleteImpact } from '@/api/queries'
import type { DeleteImpact, RecordKind } from '@/api/types'
import { type Noun, plural } from '@/lib/format'
import { notify } from '@/lib/notify'
import { RECORD_NOUNS } from '@/lib/rules'
import { ConfirmDialog } from '@/components/Dialog/ConfirmDialog'

const ACTIVITY: Noun = ['activity', 'activities']

/** "2 contacts and 1 deal", leaving out what there is none of */
const listOf = (...counts: [count: number, noun: Noun][]) =>
  counts
    .filter(([count]) => count > 0)
    .map(([count, noun]) => plural(count, noun))
    .join(' and ')

/** The end of the sentence about an organization's deals, which has to agree with how many there are. */
function losingContact({ contacts, deals }: DeleteImpact['organizations']) {
  if (deals === 1) return `${contacts ? 'that deal' : 'it'} will lose its main contact`
  return `${contacts ? 'those deals' : 'they'} will lose their main contact`
}

/** What deleting a record does to the records linked to it. */
const CONSEQUENCES: { [K in RecordKind]: (impact: DeleteImpact[K]) => string } = {
  organizations(impact) {
    const kept = listOf([impact.contacts, 'contact'], [impact.deals, 'deal'])
    if (!kept) return 'It has no contacts or deals.'
    const start = `Its ${kept} will be kept without an organization`
    return impact.deals ? `${start}, and ${losingContact(impact)}.` : `${start}.`
  },
  contacts({ deals, activities }) {
    const own = activities
      ? `Their own ${plural(activities, ACTIVITY)} will be deleted.`
      : 'They have no activities of their own.'
    if (!deals) return own
    return `They are the main contact on ${plural(deals, 'deal')}, which will be kept with no main contact. ${own}`
  },
  deals({ activities, stage_changes }) {
    const gone = listOf([activities, ACTIVITY], [stage_changes, 'stage change'])
    return gone ? `Its ${gone} will be deleted too.` : 'It has no activities.'
  },
}

interface Props<K extends RecordKind> {
  kind: K
  record: { id: number; name: string }
  onDeleted?: () => void
  onClose: () => void
}

export function DeleteRecordDialog<K extends RecordKind>({ kind, record, onDeleted, onClose }: Props<K>) {
  const { data, error } = useDeleteImpact(kind, record.id)
  const remove = useDeleteRecord(kind, record.id)
  const noun = RECORD_NOUNS[kind]
  const consequence = data ? CONSEQUENCES[kind](data) : error ? messageOf(error) : 'Checking what is linked to it.'
  return (
    <ConfirmDialog
      title={`Delete ${record.name}?`}
      description={`${consequence} This can't be undone.`}
      action={`Delete ${noun}`}
      ready={data !== undefined}
      onConfirm={async () => {
        await remove.mutateAsync()
        notify.success(`${noun[0].toUpperCase()}${noun.slice(1)} deleted`)
        onDeleted?.()
      }}
      onClose={onClose}
    />
  )
}
