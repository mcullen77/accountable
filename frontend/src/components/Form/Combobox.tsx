import { type Ref, useState } from 'react'

import { Popover } from 'radix-ui'

import { ChevronsUpDown, ICON_SIZE } from '@/components/icons'
import { type Choice, ChoiceList } from './ChoiceList'
import { Field } from './Field'
import styles from './Combobox.module.css'

interface Props {
  label: string
  required?: boolean
  error?: string
  hint?: string
  options: { id: number; name: string }[]
  value: number | null
  onChange: (id: number | null) => void
  onBlur?: () => void
  /** Shown when nothing is chosen */
  placeholder: string
  /** Offers "nothing" as a choice, with this name */
  none?: string
  disabled?: boolean
  ref?: Ref<HTMLButtonElement>
}

/** A select with a search box, for long lists of organizations and contacts. */
export function Combobox(props: Props) {
  const { label, required, error, hint, options, value, onChange, onBlur, placeholder, none, disabled, ref } = props
  const [open, setOpen] = useState(false)
  const chosen = options.find(({ id }) => id === value)
  const choices: Choice[] = none ? [{ id: null, name: none }, ...options] : options
  const setOpenState = (next: boolean) => {
    setOpen(next)
    if (!next) onBlur?.()
  }
  const choose = (id: number | null) => {
    onChange(id)
    setOpen(false)
  }
  return (
    <Field {...{ label, required, error, hint }}>
      {({ className, ...control }) => (
        <Popover.Root modal open={open} onOpenChange={setOpenState}>
          <Popover.Trigger
            {...control}
            ref={ref}
            type="button"
            role="combobox"
            className={`${className} ${styles.combobox}`}
            disabled={disabled}
          >
            <span className={chosen ? '' : 'soft'}>{chosen?.name ?? placeholder}</span>
            <ChevronsUpDown size={ICON_SIZE.inline} aria-hidden />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content className={styles.popover} align="start" sideOffset={4} aria-label={label}>
              <ChoiceList label={label} choices={choices} value={value} onChoose={choose} />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </Field>
  )
}
