import { type ReactNode, useRef, useState } from 'react'

import { Button } from '@/components/Button/Button'
import { DealForm } from '@/features/deals/DealForm/DealForm'
import { HeaderSearch } from './HeaderSearch/HeaderSearch'
import { usePageTitle, useStartAtTop } from './usePageStart'
import styles from './Page.module.css'

/** A page's header, with its title, the search box and "New deal", above its content. */
export function Page({ title, children }: { title: string; children: ReactNode }) {
  const [adding, setAdding] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  usePageTitle(title)
  useStartAtTop(heading)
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
