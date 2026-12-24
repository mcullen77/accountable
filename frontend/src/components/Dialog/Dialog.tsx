import { type ReactNode, useState } from 'react'

import { Dialog as Radix } from 'radix-ui'

import { CircleAlert, ICON_SIZE } from '@/components/icons'
import styles from './Dialog.module.css'

interface Props {
  title: string
  description?: string
  onClose: () => void
  /** Whether a click outside closes it. Off for forms, so nothing typed is lost by a stray click. */
  closeOnClickOutside?: boolean
  children: ReactNode
}

/** An open dialog. Render it to open it; when it closes, focus goes back to where it was. */
export function Dialog({ title, description, onClose, closeOnClickOutside = true, children }: Props) {
  const [opener] = useState(() => document.activeElement)
  return (
    <Radix.Root open onOpenChange={(open) => !open && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className={styles.overlay}>
          <Radix.Content
            className={styles.dialog}
            {...(description ? {} : { 'aria-describedby': undefined })}
            onInteractOutside={(event) => !closeOnClickOutside && event.preventDefault()}
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              returnFocus(opener)
            }}
          >
            <Radix.Title asChild>
              <h2>{title}</h2>
            </Radix.Title>
            {description && <Radix.Description className={styles.description}>{description}</Radix.Description>}
            {children}
          </Radix.Content>
        </Radix.Overlay>
      </Radix.Portal>
    </Radix.Root>
  )
}

/** Focus the control that opened a dialog, or the page title if the control has gone, such as a deleted row's. */
function returnFocus(opener: Element | null) {
  if (opener instanceof HTMLElement && opener.isConnected && opener !== document.body) opener.focus()
  else document.getElementById('page-title')?.focus({ preventScroll: true })
}

/** The row of buttons at the foot. Pressing one doesn't move focus, so no field shows an error and shifts the button away. */
export const DialogButtons = ({ children }: { children: ReactNode }) => (
  <div role="presentation" className={styles.buttons} onMouseDown={(event) => event.preventDefault()}>
    {children}
  </div>
)

export const Problem = ({ children }: { children: ReactNode }) => (
  <p className={styles.problem} role="alert">
    <CircleAlert size={ICON_SIZE.inline} aria-hidden />
    <span>{children}</span>
  </p>
)
