import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test } from 'vitest'

import type { Contact } from '@/api/types'
import { Notifications } from '@/lib/notify'
import { contact, META, organization } from '@/test/data'
import { fakeApi, Refusal, renderPage, type Request } from '@/test/render'
import { ContactsPage } from './ContactsPage'

const SAM = contact(1, {
  name: 'Sam Patel',
  organization_id: 1,
  organization_name: 'Northwind',
  job_title: 'Head of Sales',
  email: 'sam@northwind.com',
  phone: '555 0100',
  status: 'customer',
})
const KIM = contact(2, {
  name: 'Kim Lee',
  organization_id: 2,
  organization_name: 'Contoso',
  job_title: 'Buyer',
  email: 'kim@contoso.com',
  phone: '555 0200',
})
const ADA = contact(3, { name: 'Ada Cole', status: 'qualified' })

let answers: Record<string, unknown>
let sent: Request[]
beforeEach(() => {
  answers = {
    '/meta': META,
    '/contacts': [SAM, KIM, ADA],
    '/organizations': [organization(1, 'Northwind'), organization(2, 'Contoso')],
    '/contacts/2/delete-impact': { deals: 0, activities: 3 },
  }
  sent = fakeApi(answers)
})

const show = async () => {
  renderPage(
    <>
      <ContactsPage />
      <Notifications />
    </>,
    { route: '/contacts' },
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
const filter = (name: RegExp) => within(screen.getByRole('group', { name: 'Status' })).getByRole('button', { name })
const nameBox = () => screen.getByLabelText(/^Name/)

describe('the table', () => {
  test('starts sorted by name, with every detail and links to the records', async () => {
    await show()
    expect(rows().map((row) => cells(row).slice(0, -1))).toEqual([
      ['Ada Cole', 'No organization', '', '', '', 'Qualified'],
      ['Kim Lee', 'Contoso', 'Buyer', 'kim@contoso.com', '555 0200', 'Lead'],
      ['Sam Patel', 'Northwind', 'Head of Sales', 'sam@northwind.com', '555 0100', 'Customer'],
    ])
    expect(screen.getByRole('link', { name: 'Kim Lee' })).toHaveAttribute('href', '/contacts/2')
    expect(screen.getByRole('link', { name: 'Contoso' })).toHaveAttribute('href', '/organizations/2')
  })

  test.each([
    ['Organization', ['Kim Lee', 'Sam Patel', 'Ada Cole']],
    ['Job title', ['Kim Lee', 'Sam Patel', 'Ada Cole']],
    ['Email', ['Kim Lee', 'Sam Patel', 'Ada Cole']],
    ['Phone', ['Sam Patel', 'Kim Lee', 'Ada Cole']],
    ['Status', ['Kim Lee', 'Ada Cole', 'Sam Patel']],
  ])('sorts by %s, with empty values last', async (heading, order) => {
    await show()
    await press(heading)
    expect(names()).toEqual(order)
  })

  test.each([
    ['ada', 'Ada Cole'],
    ['no organization', 'Ada Cole'],
    ['head of', 'Sam Patel'],
    ['kim@', 'Kim Lee'],
    ['0100', 'Sam Patel'],
    ['lead', 'Kim Lee'],
  ])('finds "%s"', async (text, found) => {
    await show()
    await userEvent.type(screen.getByRole('textbox', { name: 'Search contacts' }), text)
    expect(names()).toEqual([found])
  })
})

test('the status filter shows the count of each, and only the contacts with that status', async () => {
  await show()
  const buttons = within(screen.getByRole('group', { name: 'Status' })).getAllByRole('button')
  expect(buttons.map((button) => button.textContent)).toEqual(['All3', 'Leads1', 'Qualified1', 'Customers1'])
  expect(filter(/All/)).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(filter(/Customers/))
  expect(names()).toEqual(['Sam Patel'])
  expect(filter(/Customers/)).toHaveAttribute('aria-pressed', 'true')
  expect(filter(/All/)).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(filter(/All/))
  expect(rows()).toHaveLength(3)
})

test('a new contact is saved, confirmed and shown', async () => {
  await show()
  await press('New contact')
  expect(screen.getByRole('dialog', { name: 'New contact' })).toBeVisible()
  await userEvent.type(nameBox(), 'Lee Wong')
  answers['/contacts'] = [SAM, KIM, ADA, contact(4, { name: 'Lee Wong' })]
  await press('Save contact')
  expect(await screen.findByText('Contact saved')).toBeInTheDocument()
  expect(sent).toEqual([
    {
      method: 'POST',
      path: '/contacts',
      body: { name: 'Lee Wong', email: null, phone: null, job_title: null, organization_id: null, status: 'lead' },
    },
  ])
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(await screen.findByRole('link', { name: 'Lee Wong' })).toBeVisible()
})

test('a row can be edited, and cancelling sends nothing', async () => {
  await show()
  await press('Edit Kim Lee')
  expect(screen.getByRole('dialog', { name: 'Edit contact' })).toBeVisible()
  expect(nameBox()).toHaveValue('Kim Lee')
  await userEvent.type(nameBox(), ' Jones')
  await press('Cancel')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(names()).toContain('Kim Lee')
  expect(sent).toEqual([])
})

test('a row can be deleted, after saying what goes with it', async () => {
  await show()
  await press('Delete Kim Lee')
  const dialog = screen.getByRole('dialog', { name: 'Delete Kim Lee?' })
  await waitFor(() =>
    expect(dialog).toHaveAccessibleDescription("Their own 3 activities will be deleted. This can't be undone."),
  )
  const remaining: Contact[] = [SAM, ADA]
  answers['/contacts'] = remaining
  await press('Delete contact')
  expect(await screen.findByText('Contact deleted')).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'DELETE', path: '/contacts/2', body: null }])
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(names()).toEqual(['Ada Cole', 'Sam Patel']))
})

test('a list that fails to load can be tried again', async () => {
  answers['/contacts'] = new Refusal(500, { detail: 'The database is busy' })
  renderPage(<ContactsPage />, { route: '/contacts' })
  expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy')
  answers['/contacts'] = [SAM]
  await press('Try again')
  expect(await screen.findByRole('link', { name: 'Sam Patel' })).toBeVisible()
})
