import { DropdownMenu } from 'radix-ui'
import { type ReactElement, type ReactNode, useRef } from 'react'
import type { StageId } from '../api/types'
import { STAGE_IDS, STAGE_NAMES } from '../lib/rules'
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

interface MoveProps {
  trigger: ReactElement
  stage: StageId
  onMove: (stage: StageId) => void
}

/** The other stages a deal can move to. */
export const MoveMenu = ({ trigger, stage, onMove }: MoveProps) => (
  <Menu
    trigger={trigger}
    items={STAGE_IDS.filter((id) => id !== stage).map((id) => ({
      key: id,
      label: (
        <>
          <span className={styles.dot} data-stage={id} />
          {STAGE_NAMES[id]}
        </>
      ),
      onSelect: () => onMove(id),
    }))}
  />
)
