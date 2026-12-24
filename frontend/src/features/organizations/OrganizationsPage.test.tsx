import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test } from 'vitest'

import type { Organization } from '@/api/types'
import { Notifications } from '@/lib/notify'
import { META, organization } from '@/test/data'
import { fakeApi, Refusal, renderPage, type Request } from '@/test/render'
import { OrganizationsPage } from './OrganizationsPage'

const NORTHWIND: Organization = {
  ...organization(1, 'Northwind'),
  industry: 'Food',
  website: 'https://northwind.com/',
  notes: 'Pays on time',
  contact_count: 1,
  open_deal_count: 1,
  open_value_cents: 4_820_000,
}
const CONTOSO: Organization = {
  ...organization(2, 'Contoso'),
  industry: 'Energy',
  contact_count: 4,
  open_deal_count: 3,
  open_value_cents: 100_000,
}
const FABRIKAM: Organization = { ...organization(3, 'Fabrikam'), website: 'https://fabrikam.com', contact_count: 2 }
const WEBSITE_MESSAGE = 'Enter a valid website, like example.com'

let answers: Record<string, unknown>
let sent: Request[]
beforeEach(() => {
  answers = {
    '/meta': META,
    '/organizations': [NORTHWIND, CONTOSO, FABRIKAM],
    '/organizations/2/delete-impact': { contacts: 4, deals: 3 },
  }
  sent = fakeApi(answers)
})

const show = async () => {
  renderPage(
    <>
      <OrganizationsPage />
      <Notifications />
    </>,
    { route: '/organizations' },
  )
  await screen.findByRole('table')
}
const rows = () => screen.getAllByRole('row').slice(1)
const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)
const names = () => rows().map((row) => cells(row)[0])
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const field = (name: RegExp) => screen.getByLabelText(name)

describe('the table', () => {
  test('starts sorted by name, with the figures for each', async () => {
    await show()
    expect(rows().map((row) => cells(row).slice(0, -1))).toEqual([
      ['Contoso', 'Energy', '', '4', '3', '$1,000'],
      ['Fabrikam', '', 'fabrikam.com', '2', '0', '$0'],
      ['Northwind', 'Food', 'northwind.com', '1', '1', '$48,200'],
    ])
    expect(screen.getByRole('link', { name: 'Contoso' })).toHaveAttribute('href', '/organizations/2')
    expect(screen.getByText('All amounts in US dollars')).toBeVisible()
  })

  test.each([
    ['Industry', ['Contoso', 'Northwind', 'Fabrikam']],
    ['Website', ['Fabrikam', 'Northwind', 'Contoso']],
    ['Contacts', ['Northwind', 'Fabrikam', 'Contoso']],
    ['Open deals', ['Fabrikam', 'Northwind', 'Contoso']],
    ['Open value', ['Fabrikam', 'Contoso', 'Northwind']],
  ])('sorts by %s', async (heading, order) => {
    await show()
    await press(heading)
    expect(names()).toEqual(order)
  })

  test.each([
    ['conto', 'Contoso'],
    ['food', 'Northwind'],
    ['fabrikam.com', 'Fabrikam'],
  ])('finds "%s"', async (text, found) => {
    await show()
    await userEvent.type(screen.getByRole('textbox', { name: 'Search organizations' }), text)
    expect(names()).toEqual([found])
  })
})

describe('the form', () => {
  test('adds an organization, suggesting the industries in use', async () => {
    answers['/organizations'] = [NORTHWIND, CONTOSO, FABRIKAM, { ...organization(4, 'Adatum'), industry: 'Food' }]
    await show()
    await press('New organization')
    const dialog = screen.getByRole('dialog', { name: 'New organization' })
    const suggestions = [...dialog.querySelectorAll('option')].map(({ value }) => value)
    expect(suggestions).toEqual(['Energy', 'Food'])
    await userEvent.type(field(/^Name/), 'Tailspin')
    await userEvent.type(field(/^Website/), 'tailspin.com')
    await press('Save organization')
    expect(await screen.findByText('Organization saved')).toBeInTheDocument()
    expect(sent).toEqual([
      {
        method: 'POST',
        path: '/organizations',
        body: { name: 'Tailspin', website: 'tailspin.com', industry: null, notes: null },
      },
    ])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  test('changes an organization, starting from its details', async () => {
    await show()
    await press('Edit Northwind')
    expect(screen.getByRole('dialog', { name: 'Edit organization' })).toBeVisible()
    expect(field(/^Website/)).toHaveValue('https://northwind.com/')
    expect(field(/^Industry/)).toHaveValue('Food')
    await userEvent.clear(field(/^Notes/))
    await press('Save organization')
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toEqual({
      method: 'PUT',
      path: '/organizations/1',
      body: { name: 'Northwind', website: 'https://northwind.com/', industry: 'Food', notes: null },
    })
  })

  test('starts empty where the organization has no details, and closes on Cancel', async () => {
    await show()
    await press('Edit Fabrikam')
    expect(field(/^Industry/)).toHaveValue('')
    expect(field(/^Notes/)).toHaveValue('')
    await press('Cancel')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sent).toEqual([])
  })

  test('refuses a bad website', async () => {
    await show()
    await press('New organization')
    await userEvent.type(field(/^Name/), 'Tailspin')
    await userEvent.type(field(/^Website/), 'not a website')
    await press('Save organization')
    await waitFor(() => expect(field(/^Website/)).toHaveAccessibleDescription(WEBSITE_MESSAGE))
    expect(sent).toEqual([])
  })

  test('stays open with what was typed when the save fails', async () => {
    await show()
    await press('New organization')
    await userEvent.type(field(/^Name/), 'Tailspin')
    answers['/organizations'] = new Refusal(500, { detail: 'The database is busy' })
    await press('Save organization')
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy')
    expect(field(/^Name/)).toHaveValue('Tailspin')
  })
})

test('a row can be deleted, after saying what happens to its contacts and deals', async () => {
  await show()
  await press('Delete Contoso')
  await waitFor(() =>
    expect(screen.getByRole('dialog', { name: 'Delete Contoso?' })).toHaveAccessibleDescription(
      "Its 4 contacts and 3 deals will be kept without an organization, and those deals will lose their main contact. This can't be undone.",
    ),
  )
  answers['/organizations'] = [NORTHWIND, FABRIKAM]
  await press('Delete organization')
  expect(await screen.findByText('Organization deleted')).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'DELETE', path: '/organizations/2', body: null }])
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(names()).toEqual(['Fabrikam', 'Northwind']))
})
