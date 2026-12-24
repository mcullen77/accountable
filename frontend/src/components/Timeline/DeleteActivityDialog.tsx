import { useDeleteActivity } from '@/api/mutations'
import type { Activity } from '@/api/types'
import { notify } from '@/lib/notify'
import { describe } from '@/components/ActivityList/activityKinds'
import { ConfirmDialog } from '@/components/Dialog/ConfirmDialog'

export function DeleteActivityDialog({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  const remove = useDeleteActivity()
  return (
    <ConfirmDialog
      title="Delete this activity?"
      description={`"${describe(activity)}" will be deleted. This can't be undone.`}
      action="Delete activity"
      onConfirm={async () => {
        await remove.mutateAsync(activity.id)
        notify.success('Activity deleted')
      }}
      onClose={onClose}
    />
  )
}
