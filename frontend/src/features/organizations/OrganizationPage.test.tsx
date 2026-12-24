import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test } from 'vitest'

import type { OrganizationDetail } from '@/api/types'
import { contact, deal, META, organization } from '@/test/data'
import { fakeApi, renderPage, type Request } from '@/test/render'
import { OrganizationPage } from './OrganizationPage'

const NORTHWIND: OrganizationDetail = {
  ...organization(1, 'Northwind'),
  industry: 'Food',
  website: 'https://northwind.com/',
  notes: 'Pays on time',
  open_deal_count: 1,
  open_value_cents: 4_820_000,
  contacts: [
    contact(1, { name: 'Sam Patel', job_title: 'Head of Sales', status: 'customer', organization_id: 1 }),
    contact(2, { name: 'Kim Lee', organization_id: 1 }),
  ],
  deals: [deal(5, { name: 'Renewal', stage: 'proposal', value_cents: 4_820_000 })],
}

let answers: Record<string, unknown>
let sent: Request[]
beforeEach(() => {
  answers = {
    '/meta': META,
    '/organizations': [organization(1, 'Northwind')],
    '/contacts': NORTHWIND.contacts,
    '/organizations/1': NORTHWIND,
    '/organizations/1/timeline': [],
    '/organizations/1/delete-impact': { contacts: 2, deals: 1 },
  }
  sent = fakeApi(answers)
})

const show = async () => {
  renderPage(<OrganizationPage />, { route: '/organizations/:id', at: '/organizations/1' })
  await screen.findByRole('heading', { level: 1, name: 'Northwind' })
}
const panel = (name: string) => screen.getByRole('region', { name })
const details = () =>
  within(panel('Details'))
    .getAllByRole('definition')
    .map((definition) => definition.textContent)
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const organizationPicker = () => screen.getByRole('combobox', { name: /^Organization/ })

test('shows the details and linked records, and offers no "Log activity"', async () => {
  await show()
  expect(details()).toEqual(['Food', 'northwind.com', '2', '1', '$48,200', 'Pays on time'])
  const people = within(panel('Contacts')).getAllByRole('listitem')
  expect(people.map((person) => person.textContent)).toEqual(['Sam Patel, Head of SalesCustomer', 'Kim LeeLead'])
  expect(screen.getByRole('link', { name: 'Kim Lee' })).toHaveAttribute('href', '/contacts/2')
  expect(within(panel('Deals')).getByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/5')
  expect(await screen.findByText('Nothing logged yet.')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Log activity' })).toBeNull()
})

test('says so when there is nothing to show', async () => {
  answers['/organizations/1'] = {
    ...organization(1, 'Northwind'),
    contacts: [],
    deals: [],
  } satisfies OrganizationDetail
  await show()
  expect(details()).toEqual(['None', 'None', '0', '0', '$0', 'None'])
  expect(screen.getByText('No contacts.')).toBeVisible()
  expect(screen.getByText('No deals.')).toBeVisible()
})

test('a new contact starts with the organization filled in', async () => {
  await show()
  await press('New contact')
  await waitFor(() => expect(organizationPicker()).toHaveTextContent('Northwind'))
  await userEvent.type(screen.getByLabelText(/^Name/), 'Lee Wong')
  await press('Save contact')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent).toHaveLength(1)
  expect(sent[0]).toMatchObject({
    method: 'POST',
    path: '/contacts',
    body: { name: 'Lee Wong', organization_id: 1 },
  })
})

test('a new deal starts with the organization filled in', async () => {
  await show()
  await press('New deal with Northwind')
  await waitFor(() => expect(organizationPicker()).toHaveTextContent('Northwind'))
  await userEvent.type(screen.getByLabelText(/^Name/), 'Upgrade')
  await userEvent.type(screen.getByLabelText(/^Value/), '500')
  await press('Save deal')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent).toHaveLength(1)
  expect(sent[0]).toMatchObject({
    method: 'POST',
    path: '/deals',
    body: { name: 'Upgrade', organization_id: 1, value_cents: 50_000 },
  })
})

test('can be edited', async () => {
  await show()
  await press('Edit')
  await userEvent.type(screen.getByLabelText(/^Industry/), ' and drink')
  answers['/organizations/1'] = { ...NORTHWIND, industry: 'Food and drink' }
  await press('Save organization')
  await waitFor(() => expect(details()[0]).toBe('Food and drink'))
  expect(sent).toHaveLength(1)
  expect(sent[0]).toMatchObject({ method: 'PUT', path: '/organizations/1', body: { industry: 'Food and drink' } })
})

test('deleting leaves the page', async () => {
  await show()
  await press('Delete')
  expect(await screen.findByText(/^Its 2 contacts and 1 deal will be kept without an organization/)).toBeVisible()
  await press('Delete organization')
  expect(await screen.findByText('Another page')).toBeVisible()
  expect(sent).toEqual([{ method: 'DELETE', path: '/organizations/1', body: null }])
})
