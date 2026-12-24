import type { ComponentProps } from 'react'

import styles from './Button.module.css'

interface Props extends ComponentProps<'button'> {
  look?: 'plain' | 'primary' | 'danger' | 'quiet' | 'icon'
  /** Turns red under the pointer, for a plain or icon button that deletes */
  warnsOnHover?: boolean
}

export function Button({ look = 'plain', warnsOnHover, className = '', type = 'button', ...rest }: Props) {
  const classes = [styles.button, styles[look], warnsOnHover && styles.remove, className].filter(Boolean).join(' ')
  return <button type={type} className={classes} {...rest} />
}
