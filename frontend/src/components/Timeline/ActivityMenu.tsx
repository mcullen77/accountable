import type { Activity } from '@/api/types'
import { describe } from '@/components/ActivityList/activityKinds'
import { Button } from '@/components/Button/Button'
import { Ellipsis, ICON_SIZE } from '@/components/icons'
import { Menu } from '@/components/Menu/Menu'

interface Props {
  activity: Activity
  onEdit: (activity: Activity) => void
  onDelete: (activity: Activity) => void
}

/** Edit and Delete. A stage change has neither, because it is a record of what happened. */
export const ActivityMenu = ({ activity, onEdit, onDelete }: Props) =>
  activity.kind !== 'stage_change' && (
    <Menu
      trigger={
        <Button look="quiet" aria-label={`Edit or delete: ${describe(activity)}`}>
          <Ellipsis size={ICON_SIZE.button} aria-hidden />
        </Button>
      }
      items={[
        { key: 'edit', label: 'Edit', onSelect: () => onEdit(activity) },
        { key: 'delete', label: 'Delete', onSelect: () => onDelete(activity) },
      ]}
    />
  )
