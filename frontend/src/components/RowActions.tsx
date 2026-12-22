import { Pencil, Trash2 } from 'lucide-react'
import { Button } from './Button'
import styles from './Button.module.css'

interface Props {
  name: string
  onEdit: () => void
  onDelete: () => void
}

/** Edit and Delete as icons. Their names are in the tooltip, and read out by screen readers. */
export const RowActions = ({ name, onEdit, onDelete }: Props) => (
  <>
    <Button look="icon" title="Edit" aria-label={`Edit ${name}`} onClick={onEdit}>
      <Pencil size={16} aria-hidden />
    </Button>
    <Button look="icon" className={styles.remove} title="Delete" aria-label={`Delete ${name}`} onClick={onDelete}>
      <Trash2 size={16} aria-hidden />
    </Button>
  </>
)
