import { useEffect, useMemo } from 'react'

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

import type { TableColumn } from './tableColumn'

export type Table<Row extends { id: number }> = ReturnType<typeof useSortedRows<Row>>

export interface TableRows<Row> {
  rows: Row[]
  columns: TableColumn<Row>[]
  sortBy: { id: string; desc: boolean }
}

export const PAGE_SIZES = [25, 50, 100]
const FIRST_PAGE = { pageIndex: 0, pageSize: PAGE_SIZES[0] }

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
})

/** A table's rows, searched, sorted and paged in the browser. */
export function useTableRows<Row extends { id: number }>(source: TableRows<Row>) {
  const table = useSortedRows(source)
  const found = table.getFilteredRowModel().rows.length
  const { pageIndex, pageSize } = table.state.pagination
  const lastPage = Math.max(0, Math.ceil(found / pageSize) - 1)
  // Deleting the last row of the last page leaves the page before it
  useEffect(() => {
    if (pageIndex > lastPage) table.setPageIndex(lastPage)
  }, [table, pageIndex, lastPage])

  const searchFor = (text: string) => {
    table.setGlobalFilter(text)
    table.setPageIndex(0)
  }
  const wanted: string = table.state.globalFilter ?? ''
  return { table, found, wanted, searchFor, page: { pageIndex: Math.min(pageIndex, lastPage), pageSize } }
}

function useSortedRows<Row extends { id: number }>({ rows, columns, sortBy }: TableRows<Row>) {
  const definitions = useMemo(() => columns.map(definitionOf), [columns])
  return useTable({
    features,
    columns: definitions,
    data: rows,
    getRowId: (row) => String(row.id),
    initialState: { sorting: [sortBy], pagination: FIRST_PAGE, globalFilter: '' },
    enableSortingRemoval: false,
    // Saving a row shouldn't send the reader back to page 1
    autoResetPageIndex: false,
    getColumnCanGlobalFilter: (column) => columns.some(({ id, text }) => id === column.id && text),
    globalFilterFn: (row, id, wanted: string) => {
      const text = columns.find((column) => column.id === id)?.text?.(row.original) ?? ''
      return text.toLowerCase().includes(wanted.trim().toLowerCase())
    },
  })
}

/** The table library's version of a column. */
const definitionOf = <Row>({ id, name, value, cell }: TableColumn<Row>): ColumnDef<typeof features, Row & object> => ({
  id,
  header: name,
  accessorFn: (row) => value(row) ?? undefined,
  cell: ({ row }) => cell(row.original),
  sortFn: (a, b, column) => compare(a.getValue(column), b.getValue(column)),
  sortUndefined: 'last',
  sortDescFirst: false,
})

const compare = (a: unknown, b: unknown) =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a).localeCompare(String(b), 'en', { sensitivity: 'base', numeric: true })
