import { type ReactElement, type ReactNode, useRef } from 'react'

import { DropdownMenu } from 'radix-ui'

import styles from './Menu.module.css'

interface Item {
  key: string
  label: ReactNode
  onSelect: () => void
}

/** A button's menu. The choice runs once focus is back on the button, so a dialog it opens returns focus there. */
export function Menu({ trigger, items }: { trigger: ReactElement; items: Item[] }) {
  const chosen = useRef<(() => void) | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild ref={button}>
        {trigger}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className={styles.menu}
          align="start"
          sideOffset={4}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            button.current?.focus()
            const run = chosen.current
            chosen.current = null
            run?.()
          }}
        >
          {items.map(({ key, label, onSelect }) => (
            <DropdownMenu.Item key={key} className={styles.item} onSelect={() => (chosen.current = onSelect)}>
              {label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
