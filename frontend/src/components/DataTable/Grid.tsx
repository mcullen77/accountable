import type { ReactNode } from 'react'

import { SortHeading } from './SortHeading'
import type { TableColumn } from './tableColumn'
import type { Table } from './useTableRows'
import styles from './Grid.module.css'

interface Props<Row extends { id: number }> {
  table: Table<Row>
  columns: TableColumn<Row>[]
  /** Buttons at the end of each row */
  actions: (row: Row) => ReactNode
}

/** The headings and the rows of the page that is showing. */
export const Grid = <Row extends { id: number }>(props: Props<Row>) => (
  <div className={styles.scroll}>
    <table className={styles.table}>
      <Headings {...props} />
      <Rows {...props} />
    </table>
  </div>
)

const Headings = <Row extends { id: number }>({ table, columns }: Props<Row>) => (
  <thead>
    <tr>
      {table.getFlatHeaders().map(({ column }, index) => (
        <SortHeading
          key={column.id}
          name={columns[index].name}
          className={alignment(columns[index])}
          sorted={column.getIsSorted()}
          onSort={(descending) => column.toggleSorting(descending)}
        />
      ))}
      <th>
        <span className="hidden-text">Actions</span>
      </th>
    </tr>
  </thead>
)

const Rows = <Row extends { id: number }>({ table, columns, actions }: Props<Row>) => (
  <tbody>
    {table.getRowModel().rows.map((row) => (
      <tr key={row.id}>
        {row.getAllCells().map((cell, index) => (
          <td key={cell.id} className={alignment(columns[index])}>
            <table.FlexRender cell={cell} />
          </td>
        ))}
        <td>{actions(row.original)}</td>
      </tr>
    ))}
  </tbody>
)

const alignment = <Row,>({ align }: TableColumn<Row>) => align && styles[align]
