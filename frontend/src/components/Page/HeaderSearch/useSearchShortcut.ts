import { type RefObject, useEffect } from 'react'

const TYPED_IN = 'input, textarea, select, [contenteditable]'

function isShortcut(event: KeyboardEvent) {
  if (event.key === '/') return !(event.target as HTMLElement).matches(TYPED_IN)
  return event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)
}

/** "/" or Ctrl+K moves to the search box, unless a dialog is open. */
export function useSearchShortcut(input: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isShortcut(event) || document.querySelector('[role=dialog]')) return
      event.preventDefault()
      input.current?.focus()
      input.current?.select()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [input])
}
