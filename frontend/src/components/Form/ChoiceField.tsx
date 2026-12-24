import type { RegisteredField } from '@/lib/form'
import { ICON_SIZE } from '@/components/icons'
import type { Icon } from '@/components/icons'
import styles from './ChoiceField.module.css'

interface Props {
  label: string
  options: { value: string; name: string; icon: Icon }[]
  field: RegisteredField
}

/** A few choices side by side, one of which is always chosen. */
export const ChoiceField = ({ label, options, field }: Props) => (
  <fieldset className={styles.choice}>
    <legend>{label}</legend>
    <div className={styles.options}>
      {options.map(({ value, name, icon: Icon }) => (
        <label key={value}>
          <input type="radio" value={value} {...field} />
          <Icon size={ICON_SIZE.inline} aria-hidden />
          {name}
        </label>
      ))}
    </div>
  </fieldset>
)
