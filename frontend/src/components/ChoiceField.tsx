import type { LucideIcon } from 'lucide-react'
import type { UseFormRegisterReturn } from 'react-hook-form'
import styles from './ChoiceField.module.css'

interface Props {
  label: string
  options: { value: string; name: string; icon: LucideIcon }[]
  field: UseFormRegisterReturn
}

/** A few choices side by side, one of which is always chosen. */
export const ChoiceField = ({ label, options, field }: Props) => (
  <fieldset className={styles.choice}>
    <legend>{label}</legend>
    <div className={styles.options}>
      {options.map(({ value, name, icon: Icon }) => (
        <label key={value}>
          <input type="radio" value={value} {...field} />
          <Icon size={15} aria-hidden />
          {name}
        </label>
      ))}
    </div>
  </fieldset>
)
