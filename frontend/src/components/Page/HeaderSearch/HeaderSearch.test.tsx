import type { ReactNode } from 'react'
import { useLocation } from 'react-router'

import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test } from 'vitest'

import type { SearchResults } from '@/api/types'
import { META } from '@/test/data'
import { fakeApi, Refusal, renderApp } from '@/test/render'
import { HeaderSearch } from './HeaderSearch'

const NONE: SearchResults = { organizations: [], contacts: [], deals: [] }
const NORTH: SearchResults = {
  organizations: [
    { id: 1, name: 'Northwind', industry: 'Logistics' },
    { id: 2, name: 'North Star', industry: null },
  ],
  contacts: [
    { id: 3, name: 'Norah North', status: 'customer', organization_name: 'Northwind' },
    { id: 4, name: 'Loner North', status: 'lead', organization_name: null },
  ],
  deals: [{ id: 5, name: 'North renewal', stage: 'proposal', value_cents: 4_820_000 }],
}
const NORTHW: SearchResults = { ...NONE, deals: [{ id: 6, name: 'Northwest', stage: 'won', value_cents: 100_000 }] }

const pathOf = (text: string) => `/search?q=${encodeURIComponent(text)}`
/** Nothing is found for each part of the text typed on the way to it. */
const partsOf = (text: string) =>
  Object.fromEntries([...text].map((_, index) => [pathOf(text.slice(0, index + 1)), NONE]))

beforeEach(() => {
  fakeApi({
    '/meta': META,
    ...partsOf('northw'),
    ...partsOf('xyz'),
    ...partsOf('R&D'),
    ...partsOf('bad'),
    [pathOf('north')]: NORTH,
    [pathOf('northw')]: NORTHW,
    [pathOf('R&D')]: NORTHW,
    [pathOf('bad')]: new Refusal(500, { detail: 'The search failed' }),
  })
})

const Address = () => <p data-testid="address">{useLocation().pathname}</p>

const show = async (extra?: ReactNode) => {
  renderApp(
    <>
      <HeaderSearch />
      <input aria-label="Another box" />
      <button>Another button</button>
      <Address />
      {extra}
    </>,
  )
  await screen.findByPlaceholderText('Search everything')
}
const box = () => screen.getByPlaceholderText('Search everything')
const list = () => screen.queryByRole('listbox')
const address = () => screen.getByTestId('address').textContent
const highlighted = () => screen.queryByRole('option', { selected: true })
const search = async (text: string) => {
  await userEvent.type(box(), text)
  await screen.findAllByRole('option')
}

describe('moving to the search box', () => {
  test.each(['/', '{Control>}k{/Control}', '{Meta>}k{/Meta}', '{Control>}K{/Control}'])('%s does', async (keys) => {
    await show()
    await userEvent.keyboard(keys)
    expect(box()).toHaveFocus()
    expect(box()).toHaveValue('')
  })

  test('"/" can still be typed in another box, where Ctrl+K works', async () => {
    await show()
    const other = screen.getByLabelText('Another box')
    await userEvent.type(other, 'a/b')
    expect(other).toHaveValue('a/b')
    expect(other).toHaveFocus()
    await userEvent.keyboard('{Control>}k{/Control}')
    expect(box()).toHaveFocus()
  })

  test('a plain "k" does not', async () => {
    await show()
    await userEvent.keyboard('k')
    expect(box()).not.toHaveFocus()
  })

  test('nothing does while a dialog is open', async () => {
    await show(<div role="dialog" aria-label="A form" />)
    await userEvent.keyboard('/{Control>}k{/Control}')
    expect(box()).not.toHaveFocus()
  })
})

describe('the results', () => {
  test('are grouped, each with a detail', async () => {
    await show()
    await search('north')
    for (const name of ['Organizations', 'Contacts', 'Deals']) {
      expect(screen.getByRole('group', { name })).toBeVisible()
    }
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'NorthwindLogistics',
      'North Star',
      'Norah NorthNorthwind, Customer',
      'Loner NorthLead',
      'North renewalProposal, $48.2k',
    ])
  })

  test('leave out the kinds with no matches', async () => {
    await show()
    await search('northw')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1))
    expect(screen.queryByRole('group', { name: 'Organizations' })).toBeNull()
  })

  test('can be for text with symbols, and spaces around it', async () => {
    await show()
    await userEvent.type(box(), ' R&D ')
    expect(await screen.findByRole('option', { name: /Northwest/ })).toBeVisible()
  })

  test('say when there are none', async () => {
    await show()
    await userEvent.type(box(), 'xyz')
    expect(await screen.findByText("No matches for 'xyz'")).toBeVisible()
  })

  test('say when the search fails', async () => {
    await show()
    await userEvent.type(box(), 'bad')
    expect(await screen.findByText('The search failed')).toBeVisible()
  })

  test('are not listed for spaces alone', async () => {
    await show()
    await userEvent.type(box(), '  ')
    expect(list()).toBeNull()
  })
})

describe('opening a result', () => {
  test('Enter opens the first, and empties the box', async () => {
    await show()
    await search('north')
    await waitFor(() => expect(highlighted()).toHaveTextContent('Northwind'))
    await userEvent.keyboard('{Enter}')
    expect(address()).toBe('/organizations/1')
    expect(box()).toHaveValue('')
    expect(list()).toBeNull()
  })

  test.each([
    { keys: '{ArrowDown}{ArrowDown}', path: '/contacts/3' },
    { keys: '{ArrowUp}', path: '/deals/5' },
  ])('after $keys, Enter opens $path', async ({ keys, path }) => {
    await show()
    await search('north')
    await waitFor(() => expect(highlighted()).toHaveTextContent('Northwind'))
    await userEvent.keyboard(`${keys}{Enter}`)
    expect(address()).toBe(path)
  })

  test('the first is highlighted again when the results change', async () => {
    await show()
    await search('north')
    await userEvent.keyboard('{ArrowDown}')
    expect(highlighted()).toHaveTextContent('North Star')
    await userEvent.type(box(), 'w')
    await waitFor(() => expect(highlighted()).toHaveTextContent('Northwest'))
    await userEvent.keyboard('{Enter}')
    expect(address()).toBe('/deals/6')
  })

  test('a click opens it', async () => {
    await show()
    await search('north')
    await userEvent.click(screen.getByRole('option', { name: /Loner North/ }))
    expect(address()).toBe('/contacts/4')
  })
})

describe('closing the list', () => {
  test('Escape does, keeping the text, and typing opens it again', async () => {
    await show()
    await search('north')
    await userEvent.keyboard('{Escape}')
    expect(list()).toBeNull()
    expect(box()).toHaveValue('north')
    await userEvent.type(box(), 'w')
    expect(await screen.findByRole('option', { name: /Northwest/ })).toBeVisible()
  })

  test('leaving the search does, and coming back opens it again', async () => {
    await show()
    await search('north')
    await userEvent.click(screen.getByRole('button', { name: 'Another button' }))
    expect(list()).toBeNull()
    await userEvent.click(box())
    expect(list()).toBeVisible()
  })

  test.each([
    { how: 'a click', clear: () => userEvent.click(screen.getByRole('button', { name: 'Clear the search box' })) },
    { how: 'Tab and Enter', clear: () => userEvent.keyboard('{Tab}{Enter}') },
  ])('the clear button does, by $how, and stays in the box', async ({ clear }) => {
    await show()
    await search('north')
    await clear()
    expect(box()).toHaveValue('')
    expect(box()).toHaveFocus()
    expect(address()).toBe('/')
    expect(list()).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear the search box' })).toBeNull()
  })
})
