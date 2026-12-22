import { Button } from './Button'

interface Props {
  name: string
  onEdit: () => void
  onDelete: () => void
}

export const RowActions = ({ name, onEdit, onDelete }: Props) => (
  <>
    <Button look="quiet" aria-label={`Edit ${name}`} onClick={onEdit}>
      Edit
    </Button>
    <Button look="quiet" aria-label={`Delete ${name}`} onClick={onDelete}>
      Delete
    </Button>
  </>
)
