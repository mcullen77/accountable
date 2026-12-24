import type { ReactNode } from 'react'

import { Button } from '@/components/Button/Button'
import { ICON_SIZE, Pencil, Trash2 } from '@/components/icons'
import styles from './DetailsPanel.module.css'

export type Detail = [name: string, value: ReactNode]

interface Props {
  details: Detail[]
  onEdit: () => void
  onDelete: () => void
  /** Extra buttons, before Edit and Delete */
  children?: ReactNode
}

export const DetailsPanel = ({ details, onEdit, onDelete, children }: Props) => (
  <section className="panel" aria-labelledby="details-heading">
    <h2 id="details-heading">Details</h2>
    <dl className={styles.details}>
      {details.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value ?? <span className="soft">None</span>}</dd>
        </div>
      ))}
    </dl>
    <div className={styles.buttons}>
      {children}
      <Button title="Edit" aria-label="Edit" onClick={onEdit}>
        <Pencil size={ICON_SIZE.button} aria-hidden />
      </Button>
      <Button warnsOnHover title="Delete" aria-label="Delete" onClick={onDelete}>
        <Trash2 size={ICON_SIZE.button} aria-hidden />
      </Button>
    </div>
  </section>
)
