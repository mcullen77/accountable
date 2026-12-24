import type { ReactNode } from 'react'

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
