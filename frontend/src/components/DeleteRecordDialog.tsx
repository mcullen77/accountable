import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { messageOf } from '../api/client'
import { impactQuery, useDeleteRecord } from '../api/queries'
import type { DeleteImpact, RecordKind } from '../api/types'
import { plural } from '../lib/format'
import { ConfirmDialog } from './ConfirmDialog'

const NOUNS: Record<RecordKind, string> = { organizations: 'organization', contacts: 'contact', deals: 'deal' }

/** What deleting a record does to the records linked to it. */
const CONSEQUENCES: { [K in RecordKind]: (impact: DeleteImpact[K]) => string } = {
  organizations({ contacts, deals }) {
    if (!contacts && !deals) return 'It has no contacts or deals.'
    const kept = [contacts && plural(contacts, 'contact'), deals && plural(deals, 'deal')].filter(Boolean).join(' and ')
    if (!deals) return `Its ${kept} will be kept without an organization.`
    const which = contacts ? (deals === 1 ? 'that deal' : 'those deals') : 'it'
    const losing = contacts || deals === 1 ? which : 'they'
    return `Its ${kept} will be kept without an organization, and ${losing} will lose ${deals === 1 ? 'its' : 'their'} main contact.`
  },
  contacts({ deals, activities }) {
    const sentences = []
    if (deals) sentences.push(`They are the main contact on ${plural(deals, 'deal')}, which will be kept with no main contact.`)
    sentences.push(activities ? `Their own ${plural(activities, 'activity', 'activities')} will be deleted.` : 'They have no activities of their own.')
    return sentences.join(' ')
  },
  deals({ activities, stage_changes }) {
    const gone = [
      activities && plural(activities, 'activity', 'activities'),
      stage_changes && plural(stage_changes, 'stage change'),
    ].filter(Boolean)
    return gone.length ? `Its ${gone.join(' and ')} will be deleted too.` : 'It has no activities.'
  },
}

interface Props<K extends RecordKind> {
  kind: K
  record: { id: number; name: string }
  onDeleted?: () => void
  onClose: () => void
}

export function DeleteRecordDialog<K extends RecordKind>({ kind, record, onDeleted, onClose }: Props<K>) {
  const { data, error } = useQuery({ ...impactQuery(kind, record.id), gcTime: 0 })
  const remove = useDeleteRecord(kind, record.id)
  const noun = NOUNS[kind]
  const consequence = data ? CONSEQUENCES[kind](data) : error ? messageOf(error) : 'Checking what is linked to it.'
  return (
    <ConfirmDialog
      title={`Delete ${record.name}?`}
      description={`${consequence} This can't be undone.`}
      action={`Delete ${noun}`}
      ready={data !== undefined}
      onConfirm={async () => {
        await remove.mutateAsync()
        toast.success(`${noun[0].toUpperCase()}${noun.slice(1)} deleted`)
        onDeleted?.()
      }}
      onClose={onClose}
    />
  )
}
