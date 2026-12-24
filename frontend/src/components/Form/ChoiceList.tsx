import { Command } from 'cmdk'

import { Check, ICON_SIZE } from '@/components/icons'
import styles from './ChoiceList.module.css'

export interface Choice {
  /** Null chooses nothing */
  id: number | null
  name: string
}

interface Props {
  label: string
  choices: Choice[]
  value: number | null
  onChoose: (id: number | null) => void
}

const contains = (name: string, search: string) => name.toLowerCase().includes(search.trim().toLowerCase())

/** The search box and the choices in an open Combobox. */
export const ChoiceList = ({ label, choices, value, onChoose }: Props) => (
  // The library searches for ids, and the names are their keywords
  <Command label={label} filter={(_id, search, keywords) => Number(contains(keywords?.[0] ?? '', search))}>
    <Command.Input className={styles.filter} placeholder="Type to search" />
    <Command.List className={styles.options}>
      <Command.Empty className={styles.none}>No matches</Command.Empty>
      {choices.map(({ id, name }) => (
        <Command.Item
          key={id}
          value={String(id)}
          keywords={[name]}
          className={styles.option}
          onSelect={() => onChoose(id)}
        >
          {name}
          {id === value && <Check size={ICON_SIZE.inline} aria-label="Chosen" />}
        </Command.Item>
      ))}
    </Command.List>
  </Command>
)
