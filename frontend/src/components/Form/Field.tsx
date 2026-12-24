import { type ComponentProps, type ReactNode, useId } from 'react'

import { CircleAlert, ICON_SIZE, TriangleAlert } from '@/components/icons'
import styles from './Form.module.css'

interface FieldProps {
  label: string
  required?: boolean
  error?: string
  hint?: string
}

interface ControlProps {
  id: string
  className: string
  'aria-invalid': boolean
  'aria-describedby': string | undefined
}

/** A label, a control and its error message, tied together for screen readers. */
export function Field({
  label,
  required,
  error,
  hint,
  children,
}: FieldProps & { children: (control: ControlProps) => ReactNode }) {
  const id = useId()
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
        {required && ' (required)'}
      </label>
      {children({
        id,
        className: styles.control,
        'aria-invalid': Boolean(error),
        'aria-describedby': error || hint ? `${id}-note` : undefined,
      })}
      {error ? (
        <p className={styles.error} id={`${id}-note`} data-field-error>
          <CircleAlert size={ICON_SIZE.note} aria-hidden />
          {error}
        </p>
      ) : (
        hint && (
          <p className={styles.hint} id={`${id}-note`}>
            {hint}
          </p>
        )
      )}
    </div>
  )
}

type TextProps = FieldProps & { prefix?: string; suffix?: string } & Omit<ComponentProps<'input'>, 'prefix'>

export function TextField({ label, required, error, hint, prefix, suffix, ...input }: TextProps) {
  return (
    <Field {...{ label, required, error, hint }}>
      {({ className, ...control }) => {
        const classes = [className, prefix && styles.withPrefix, suffix && styles.withSuffix].filter(Boolean).join(' ')
        return (
          <div className={styles.affixed}>
            {prefix && <span className={styles.prefix}>{prefix}</span>}
            <input autoComplete="off" className={classes} {...control} {...input} />
            {suffix && <span className={styles.suffix}>{suffix}</span>}
          </div>
        )
      }}
    </Field>
  )
}

export function TextArea({ label, required, error, hint, ...input }: FieldProps & ComponentProps<'textarea'>) {
  return (
    <Field {...{ label, required, error, hint }}>{(control) => <textarea rows={3} {...control} {...input} />}</Field>
  )
}

interface SelectProps extends FieldProps, ComponentProps<'select'> {
  options: { value: string; name: string }[]
}

export function SelectField({ label, required, error, hint, options, ...input }: SelectProps) {
  return (
    <Field {...{ label, required, error, hint }}>
      {(control) => (
        <select {...control} {...input}>
          {options.map(({ value, name }) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}

export const Pair = ({ children }: { children: ReactNode }) => <div className={styles.pair}>{children}</div>

/** Says what saving will also do, such as clearing a main contact. */
export const Warning = ({ children }: { children: ReactNode }) => (
  <p className={styles.warning} role="status">
    <TriangleAlert size={ICON_SIZE.inline} aria-hidden />
    <span>{children}</span>
  </p>
)

export const CheckField = ({ label, ...input }: { label: string } & ComponentProps<'input'>) => (
  <label className={styles.check}>
    <input type="checkbox" {...input} />
    {label}
  </label>
)
