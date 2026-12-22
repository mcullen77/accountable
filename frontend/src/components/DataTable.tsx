import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  type ColumnDef,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, Search } from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef } from 'react'
import { Button } from './Button'
import styles from './DataTable.module.css'
import { Empty } from './States'

export interface TableColumn<Row> {
  id: string
  name: string
  /** What the column sorts by. Rows with nothing sort last. */
  value: (row: Row) => string | number | null
  /** What the search box looks in. Leave out for columns it shouldn't search. */
  text?: (row: Row) => string | null
  cell: (row: Row) => ReactNode
  align?: 'right'
}

interface Props<Row> {
  /** The plural name, such as "contacts" */
  noun: string
  rows: Row[]
  columns: TableColumn<Row>[]
  sortBy: { id: string; desc: boolean }
  /** Buttons at the end of each row */
  actions: (row: Row) => ReactNode
  /** Shown beside the search box */
  filter?: ReactNode
  addButton: ReactNode
}

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
})

const compare = (a: unknown, b: unknown) =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a).localeCompare(String(b), 'en', { sensitivity: 'base', numeric: true })

/** A table that searches, sorts and pages in the browser. */
export function DataTable<Row extends { id: number }>(props: Props<Row>) {
  const { noun, rows, columns, sortBy, actions, filter, addButton } = props
  const search = useRef<HTMLInputElement>(null)
  const definitions = useMemo(
    () =>
      columns.map(
        ({ id, name, value, cell }): ColumnDef<typeof features, Row> => ({
          id,
          header: name,
          accessorFn: (row) => value(row) ?? undefined,
          cell: ({ row }) => cell(row.original),
          sortFn: (a, b, column) => compare(a.getValue(column), b.getValue(column)),
          sortUndefined: 'last',
          sortDescFirst: false,
        }),
      ),
    [columns],
  )
  const table = useTable({
    features,
    columns: definitions,
    data: rows,
    getRowId: (row) => String(row.id),
    initialState: { sorting: [sortBy], pagination: { pageIndex: 0, pageSize: 25 }, globalFilter: '' },
    enableSortingRemoval: false,
    // Saving a row shouldn't send the reader back to page 1
    autoResetPageIndex: false,
    getColumnCanGlobalFilter: (column) => columns.some(({ id, text }) => id === column.id && text),
    globalFilterFn: (row, id, wanted: string) => {
      const text = columns.find((column) => column.id === id)?.text?.(row.original) ?? ''
      return text.toLowerCase().includes(wanted.trim().toLowerCase())
    },
  })

  const wanted: string = table.state.globalFilter ?? ''
  const found = table.getFilteredRowModel().rows.length
  const { pageIndex, pageSize } = table.state.pagination
  // Deleting the last row of the last page leaves the page before it
  const lastPage = Math.max(0, Math.ceil(found / pageSize) - 1)
  useEffect(() => {
    if (pageIndex > lastPage) table.setPageIndex(lastPage)
  }, [table, pageIndex, lastPage])
  const first = Math.min(pageIndex, lastPage) * pageSize

  const searchFor = (text: string) => {
    table.setGlobalFilter(text)
    table.setPageIndex(0)
  }

  return (
    <section className="panel" aria-label={`All ${noun}`}>
      <div className={styles.tools}>
        <div className={styles.search}>
          <Search size={18} aria-hidden />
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
        <Empty
          action={
            wanted && (
              <Button
                onClick={() => {
                  searchFor('')
                  search.current?.focus()
                }}
              >
                Clear search
              </Button>
            )
          }
        >
          {wanted ? `No ${noun} match '${wanted.trim()}'.` : `No ${noun} here yet.`}
        </Empty>
      ) : (
        <>
          <div className={styles.scroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  {table.getFlatHeaders().map(({ column }, index) => {
                    const sorted = column.getIsSorted()
                    const Arrow = sorted === 'desc' ? ArrowDown : ArrowUp
                    return (
                      <th
                        key={column.id}
                        className={columns[index].align && styles.right}
                        aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}
                      >
                        <button type="button" onClick={() => column.toggleSorting(sorted === 'asc')}>
                          {columns[index].name}
                          {sorted && <Arrow size={13} aria-hidden />}
                        </button>
                      </th>
                    )
                  })}
                  <th>
                    <span className="hidden-text">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id}>
                    {row.getAllCells().map((cell, index) => (
                      <td key={cell.id} className={columns[index].align && styles.right}>
                        <table.FlexRender cell={cell} />
                      </td>
                    ))}
                    <td>{actions(row.original)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.pager}>
            <label>
              Rows per page{' '}
              <select
                value={pageSize}
                onChange={(event) => table.setPagination({ pageIndex: 0, pageSize: Number(event.target.value) })}
              >
                {[25, 50, 100].map((size) => (
                  <option key={size}>{size}</option>
                ))}
              </select>
            </label>
            <span role="status">
              {first + 1}-{Math.min(found, first + pageSize)} of {found.toLocaleString('en-US')}
            </span>
            <Button disabled={first === 0} onClick={() => table.setPageIndex(pageIndex - 1)}>
              Previous
            </Button>
            <Button disabled={pageIndex >= lastPage} onClick={() => table.setPageIndex(pageIndex + 1)}>
              Next
            </Button>
          </div>
        </>
      )}
    </section>
  )
}
