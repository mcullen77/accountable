import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { Command } from 'cmdk'

import { messageOf } from '@/api/client'
import { useSearch } from '@/api/queries'
import { ICON_SIZE, SearchIcon, X } from '@/components/icons'
import { HitList } from './HitList'
import { groupHits } from './searchHits'
import { useSearchShortcut } from './useSearchShortcut'
import styles from './HeaderSearch.module.css'

/** Finds organizations, contacts and deals by name from any page. "/" or Ctrl+K moves to it. */
export function HeaderSearch() {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const wanted = useDeferredValue(text.trim())
  const { data, error } = useSearch(wanted)
  const groups = useMemo(() => data && groupHits(data), [data])
  const showing = open && wanted !== ''
  useSearchShortcut(input)

  // Highlight the first result each time they change, so Enter always has something to open
  const [highlighted, setHighlighted] = useState('')
  const [listed, setListed] = useState(groups)
  if (groups !== listed) {
    setListed(groups)
    setHighlighted(groups?.[0]?.hits[0].path ?? '')
  }

  const openRecord = (path: string) => {
    setText('')
    setOpen(false)
    void navigate(`/${path}`)
  }

  return (
    <Command
      className={styles.search}
      label="Search organizations, contacts and deals"
      shouldFilter={false}
      value={highlighted}
      onValueChange={setHighlighted}
      loop
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false)
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <SearchIcon className={styles.icon} size={ICON_SIZE.button} aria-hidden />
      <Command.Input
        ref={input}
        className={styles.input}
        value={text}
        placeholder="Search everything"
        aria-expanded={showing}
        onFocus={() => setOpen(true)}
        onValueChange={(value) => {
          setText(value)
          setOpen(true)
        }}
      />
      {text && (
        <button
          type="button"
          className={styles.clear}
          aria-label="Clear the search box"
          // Enter here must clear the box, not open the highlighted result
          onKeyDown={(event) => event.key === 'Enter' && event.stopPropagation()}
          onClick={() => {
            setText('')
            input.current?.focus()
          }}
        >
          <X size={ICON_SIZE.row} aria-hidden />
        </button>
      )}
      <Command.List className={styles.results} hidden={!showing} label="Search results">
        {error && <p className={styles.none}>{messageOf(error)}</p>}
        {groups?.length === 0 && <Command.Empty className={styles.none}>No matches for '{wanted}'</Command.Empty>}
        {groups?.map((group) => (
          <HitList key={group.heading} group={group} onOpen={openRecord} />
        ))}
      </Command.List>
    </Command>
  )
}
