import type { ReactNode } from 'react'

import styles from './LinkedPanel.module.css'

/** A list of the records linked to this one. */
export const LinkedPanel = ({ name, action, children }: { name: string; action?: ReactNode; children: ReactNode }) => (
  <section className="panel" aria-label={name}>
    <div className={styles.heading}>
      <h2>{name}</h2>
      {action}
    </div>
    <ul className={styles.linked}>{children}</ul>
  </section>
)
