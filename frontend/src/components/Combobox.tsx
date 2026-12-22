import { Command } from 'cmdk'
import { Check, ChevronsUpDown } from 'lucide-react'
import { Popover } from 'radix-ui'
import { type Ref, useState } from 'react'
import { Field } from './Field'
import styles from './Form.module.css'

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
  const choose = (id: number | null) => {
    onChange(id)
    setOpen(false)
  }
  const option = (id: number | null, name: string) => (
    <Command.Item key={id} value={String(id)} keywords={[name]} className={styles.option} onSelect={() => choose(id)}>
      {name}
      {id === value && <Check size={15} aria-label="Chosen" />}
    </Command.Item>
  )
  const setOpenState = (next: boolean) => {
    setOpen(next)
    if (!next) onBlur?.()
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
            <ChevronsUpDown size={15} aria-hidden />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content className={styles.popover} align="start" sideOffset={4} aria-label={label}>
              <Command label={label} filter={(_id, search, keywords) => Number(contains(keywords?.[0] ?? '', search))}>
                <Command.Input className={styles.filter} placeholder="Type to search" />
                <Command.List className={styles.options}>
                  <Command.Empty className={styles.none}>No matches</Command.Empty>
                  {none && option(null, none)}
                  {options.map(({ id, name }) => option(id, name))}
                </Command.List>
              </Command>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </Field>
  )
}

const contains = (name: string, search: string) => name.toLowerCase().includes(search.trim().toLowerCase())
