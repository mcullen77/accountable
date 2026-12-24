import { type RefObject, useEffect } from 'react'
import { useLocation } from 'react-router'

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} - Accountable`
  }, [title])
}

let previousPath: string | null = null

/** After following a link, start from the top of the new page, for the keyboard and screen readers too. */
export function useStartAtTop(heading: RefObject<HTMLElement | null>) {
  const { pathname } = useLocation()
  useEffect(() => {
    if (previousPath !== null && previousPath !== pathname) {
      window.scrollTo(0, 0)
      heading.current?.focus({ preventScroll: true })
    }
    previousPath = pathname
  }, [heading, pathname])
}
