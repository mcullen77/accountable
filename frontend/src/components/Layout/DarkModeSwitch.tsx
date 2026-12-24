import { useId, useState } from 'react'

import { Switch } from 'radix-ui'

import { isDarkMode, setDarkMode } from '@/lib/theme'
import styles from './DarkModeSwitch.module.css'

export function DarkModeSwitch() {
  const id = useId()
  const [dark, setDark] = useState(isDarkMode)
  const change = (on: boolean) => {
    setDarkMode(on)
    setDark(on)
  }
  return (
    <label className={styles.row} htmlFor={id}>
      Dark mode
      <Switch.Root id={id} className={styles.track} checked={dark} onCheckedChange={change}>
        <Switch.Thumb className={styles.thumb} />
      </Switch.Root>
    </label>
  )
}
