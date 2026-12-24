import { Button } from '@/components/Button/Button'
import { ICON_SIZE, Pencil, Trash2 } from '@/components/icons'

interface Props {
  name: string
  onEdit: () => void
  onDelete: () => void
}

/** Edit and Delete as icons. Their names are in the tooltip, and read out by screen readers. */
export const RowActions = ({ name, onEdit, onDelete }: Props) => (
  <>
    <Button look="icon" title="Edit" aria-label={`Edit ${name}`} onClick={onEdit}>
      <Pencil size={ICON_SIZE.row} aria-hidden />
    </Button>
    <Button look="icon" warnsOnHover title="Delete" aria-label={`Delete ${name}`} onClick={onDelete}>
      <Trash2 size={ICON_SIZE.row} aria-hidden />
    </Button>
  </>
)
