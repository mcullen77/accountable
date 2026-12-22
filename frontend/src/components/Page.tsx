import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { DealForm } from '../features/deals/DealForm'
import { Button } from './Button'
import { HeaderSearch } from './HeaderSearch'
import styles from './Page.module.css'

let previousPath: string | null = null

/** A page's header, with its title, the search box and "New deal", above its content. */
export function Page({ title, children }: { title: string; children: ReactNode }) {
  const [adding, setAdding] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const { pathname } = useLocation()
  useEffect(() => {
    document.title = `${title} - Accountable`
  }, [title])
  // After following a link, start from the top of the new page, for the keyboard and screen readers too
  useEffect(() => {
    if (previousPath !== null && previousPath !== pathname) {
      window.scrollTo(0, 0)
      heading.current?.focus({ preventScroll: true })
    }
    previousPath = pathname
  }, [pathname])
  return (
    <>
      <header className={styles.header}>
        <h1 id="page-title" ref={heading} tabIndex={-1}>
          {title}
        </h1>
        <HeaderSearch />
        <Button look="primary" onClick={() => setAdding(true)}>
          New deal
        </Button>
      </header>
      <main>{children}</main>
      {adding && <DealForm onClose={() => setAdding(false)} />}
    </>
  )
}
