import { CountPill } from '@/components/Badges/Badges'
import styles from './FilterBar.module.css'

interface Props<Value> {
  label: string
  /** Null shows everything */
  options: { value: Value | null; name: string; count: number }[]
  value: Value | null
  onChange: (value: Value | null) => void
}

/** Buttons beside a table's search box that show one kind of row at a time. */
export const FilterBar = <Value extends string>({ label, options, value: chosen, onChange }: Props<Value>) => (
  <div className={styles.filter} role="group" aria-label={label}>
    {options.map(({ value, name, count }) => (
      <button key={name} type="button" aria-pressed={chosen === value} onClick={() => onChange(value)}>
        {name}
        <CountPill count={count} />
      </button>
    ))}
  </div>
)
