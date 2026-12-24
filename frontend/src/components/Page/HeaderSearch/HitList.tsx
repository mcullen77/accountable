import { Command } from 'cmdk'

import type { HitGroup } from './searchHits'
import styles from './HeaderSearch.module.css'

/** One kind of record in the results. */
export const HitList = ({ group, onOpen }: { group: HitGroup; onOpen: (path: string) => void }) => (
  <Command.Group heading={group.heading}>
    {group.hits.map(({ path, name, detail }) => (
      <Command.Item key={path} value={path} className={styles.item} onSelect={() => onOpen(path)}>
        <b>{name}</b>
        <span className={styles.detail}>{detail}</span>
      </Command.Item>
    ))}
  </Command.Group>
)
