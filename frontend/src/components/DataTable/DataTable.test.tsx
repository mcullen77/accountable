import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test } from 'vitest'

import { money, shortDate } from '@/lib/format'
import { DataTable } from './DataTable'
import type { TableColumn } from './tableColumn'

interface Row {
  id: number
  name: string
  value: number
  date: string | null
}

const COLUMNS: TableColumn<Row>[] = [
  { id: 'name', name: 'Name', value: (row) => row.name, text: (row) => row.name, cell: (row) => row.name },
  { id: 'value', name: 'Value', value: (row) => row.value, cell: (row) => money(row.value) },
  { id: 'date', name: 'Date', value: (row) => row.date, cell: (row) => row.date && shortDate(row.date) },
]

const show = (rows: Row[]) =>
  render(
    <DataTable
      noun="things"
      rows={rows}
      columns={COLUMNS}
      sortBy={{ id: 'name', desc: false }}
      actions={(row) => <button>Edit {row.name}</button>}
      addButton={<button>New thing</button>}
    />,
  )

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)
const heading = (name: string) => screen.getByRole('columnheader', { name })

describe('R2: a small table', () => {
  beforeEach(() => {
    show([
      { id: 1, name: 'banana', value: 90_000, date: '2026-12-01' },
      { id: 2, name: 'Apple', value: 1_000_000, date: null },
      { id: 3, name: 'cherry', value: 200_000, date: '2025-12-31' },
    ])
  })

  test('sorts text whatever its case, and says so', () => {
    expect(names()).toEqual(['Apple', 'banana', 'cherry'])
    expect(heading('Name')).toHaveAttribute('aria-sort', 'ascending')
    expect(heading('Value')).toHaveAttribute('aria-sort', 'none')
  })
  test('sorts money by amount, both ways', async () => {
    await userEvent.click(within(heading('Value')).getByRole('button'))
    expect(names()).toEqual(['banana', 'cherry', 'Apple'])
    await userEvent.click(within(heading('Value')).getByRole('button'))
    expect(names()).toEqual(['Apple', 'cherry', 'banana'])
    expect(heading('Value')).toHaveAttribute('aria-sort', 'descending')
    expect(heading('Name')).toHaveAttribute('aria-sort', 'none')
  })
  test('sorts dates by day, with missing ones last both ways', async () => {
    await userEvent.click(within(heading('Date')).getByRole('button'))
    expect(names()).toEqual(['cherry', 'banana', 'Apple'])
    await userEvent.keyboard('{Enter}')
    expect(names()).toEqual(['banana', 'cherry', 'Apple'])
  })
  test('says when nothing matches, and clears the search', async () => {
    const search = screen.getByRole('textbox', { name: 'Search things' })
    await userEvent.type(search, 'xyz')
    expect(screen.getByText("No things match 'xyz'.")).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(names()).toHaveLength(3)
    expect(search).toHaveFocus()
  })
})

describe('R2: pages', () => {
  const many = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      id: index + 1,
      name: `Thing ${String(index + 1).padStart(2, '0')}`,
      value: index,
      date: null,
    }))

  test('25 to a page, forwards and back', async () => {
    show(many(60))
    expect(names()).toHaveLength(25)
    expect(screen.getByText('1-25 of 60')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(names()).toHaveLength(10)
    expect(screen.getByText('51-60 of 60')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })
  test('searching goes back to page 1', async () => {
    show(many(60))
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await userEvent.type(screen.getByRole('textbox'), 'thing 0')
    expect(names()[0]).toBe('Thing 01')
    expect(screen.getByText('1-9 of 9')).toBeVisible()
  })
  test('the page size can change', async () => {
    show(many(60))
    await userEvent.selectOptions(screen.getByRole('combobox'), '50')
    expect(names()).toHaveLength(50)
  })
})

test('R2: an empty table says so', () => {
  show([])
  expect(screen.getByText('No things here yet.')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull()
})
