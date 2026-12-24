import { type ReactNode, useRef } from 'react'

import { Button } from '@/components/Button/Button'
import { ICON_SIZE, SearchIcon } from '@/components/icons'
import { Empty } from '@/components/States/States'
import { Grid } from './Grid'
import { Pager } from './Pager'
import { PAGE_SIZES, type TableRows, useTableRows } from './useTableRows'
import styles from './DataTable.module.css'

interface Props<Row> extends TableRows<Row> {
  /** The plural name, such as "contacts" */
  noun: string
  /** Buttons at the end of each row */
  actions: (row: Row) => ReactNode
  /** Shown beside the search box */
  filter?: ReactNode
  addButton: ReactNode
}

/** A table that searches, sorts and pages in the browser. */
export function DataTable<Row extends { id: number }>(props: Props<Row>) {
  const { noun, columns, actions, filter, addButton } = props
  const search = useRef<HTMLInputElement>(null)
  const { table, found, wanted, page, searchFor } = useTableRows(props)
  const clearSearch = () => {
    searchFor('')
    search.current?.focus()
  }
  return (
    <section className="panel" aria-label={`All ${noun}`}>
      <div className={styles.tools}>
        <div className={styles.search}>
          <SearchIcon size={ICON_SIZE.button} aria-hidden />
          <input
            ref={search}
            aria-label={`Search ${noun}`}
            placeholder={`Search ${noun}`}
            value={wanted}
            onChange={(event) => searchFor(event.target.value)}
          />
        </div>
        {filter}
        {addButton}
      </div>
      {found === 0 ? (
        <NoRows noun={noun} wanted={wanted.trim()} onClear={clearSearch} />
      ) : (
        <>
          <Grid table={table} columns={columns} actions={actions} />
          <Pager found={found} page={page} sizes={PAGE_SIZES} onChange={(next) => table.setPagination(next)} />
        </>
      )}
    </section>
  )
}

const NoRows = ({ noun, wanted, onClear }: { noun: string; wanted: string; onClear: () => void }) =>
  wanted ? (
    <Empty action={<Button onClick={onClear}>Clear search</Button>}>
      No {noun} match '{wanted}'.
    </Empty>
  ) : (
    <Empty>No {noun} here yet.</Empty>
  )
