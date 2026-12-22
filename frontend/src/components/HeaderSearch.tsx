import { useQuery } from '@tanstack/react-query'
import { Command } from 'cmdk'
import { X } from 'lucide-react'
import { useDeferredValue, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { messageOf } from '../api/client'
import { searchQuery } from '../api/queries'
import type { RecordKind } from '../api/types'
import { shortMoney } from '../lib/format'
import { STAGE_NAMES, STATUS_NAMES } from '../lib/rules'
import styles from './HeaderSearch.module.css'
import { SearchIcon } from './icons'

/** Finds organizations, contacts and deals by name from any page. "/" or Ctrl+K moves to it. */
export function HeaderSearch() {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const wanted = useDeferredValue(text.trim())
  const { data, error } = useQuery({ ...searchQuery(wanted), enabled: wanted !== '' })
  const showing = open && wanted !== ''

  // Highlight the first result each time they change, so Enter always has something to open
  const [highlighted, setHighlighted] = useState('')
  useEffect(() => {
    const first = (['organizations', 'contacts', 'deals'] as const).find((kind) => data?.[kind].length)
    setHighlighted(first && data ? `${first}/${data[first][0].id}` : '')
  }, [data])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      const typing = target.matches('input, textarea, select, [contenteditable]')
      const shortcut =
        (event.key === '/' && !typing) || (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey))
      if (shortcut && !document.querySelector('[role=dialog]')) {
        event.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const item = (kind: RecordKind, id: number, name: string, detail: string) => (
    <Command.Item
      key={id}
      value={`${kind}/${id}`}
      className={styles.item}
      onSelect={() => {
        setText('')
        setOpen(false)
        void navigate(`/${kind}/${id}`)
      }}
    >
      <b>{name}</b>
      <span className={styles.detail}>{detail}</span>
    </Command.Item>
  )
  const nothing = data && !data.organizations.length && !data.contacts.length && !data.deals.length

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
      <SearchIcon className={styles.icon} size={18} aria-hidden />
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
          <X size={16} aria-hidden />
        </button>
      )}
      <Command.List className={styles.results} hidden={!showing} label="Search results">
        {error && <p className={styles.none}>{messageOf(error)}</p>}
        {nothing && <Command.Empty className={styles.none}>No matches for '{wanted}'</Command.Empty>}
        {data && data.organizations.length > 0 && (
          <Command.Group heading="Organizations">
            {data.organizations.map((hit) => item('organizations', hit.id, hit.name, hit.industry ?? ''))}
          </Command.Group>
        )}
        {data && data.contacts.length > 0 && (
          <Command.Group heading="Contacts">
            {data.contacts.map((hit) =>
              item('contacts', hit.id, hit.name, [hit.organization_name, STATUS_NAMES[hit.status]].filter(Boolean).join(', ')),
            )}
          </Command.Group>
        )}
        {data && data.deals.length > 0 && (
          <Command.Group heading="Deals">
            {data.deals.map((hit) => item('deals', hit.id, hit.name, `${STAGE_NAMES[hit.stage]}, ${shortMoney(hit.value_cents)}`))}
          </Command.Group>
        )}
      </Command.List>
    </Command>
  )
}
