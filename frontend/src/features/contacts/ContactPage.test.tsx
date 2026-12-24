import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test } from 'vitest'

import type { ContactDetail } from '@/api/types'
import { activity, contact, deal, META, organization } from '@/test/data'
import { fakeApi, renderPage, type Request } from '@/test/render'
import { ContactPage } from './ContactPage'

const SAM: ContactDetail = {
  ...contact(1, {
    name: 'Sam Patel',
    organization_id: 1,
    organization_name: 'Northwind',
    job_title: 'Head of Sales',
    email: 'sam@northwind.com',
    phone: '555-0100',
    status: 'customer',
  }),
  deals: [
    deal(5, { name: 'Renewal', stage: 'proposal', value_cents: 4_820_000, close_date: '2026-12-01' }),
    deal(6, { name: 'Audit', stage: 'won', value_cents: 1_000_000, close_date: '2026-12-10' }),
  ],
}

let answers: Record<string, unknown>
let sent: Request[]
beforeEach(() => {
  answers = {
    '/meta': META,
    '/contacts/1': SAM,
    '/contacts/1/timeline': [
      activity(8, { contact_id: 1, contact_name: 'Sam Patel', description: 'Rang about price' }),
    ],
    '/contacts/1/delete-impact': { deals: 2, activities: 1 },
    '/organizations': [organization(1, 'Northwind')],
  }
  sent = fakeApi(answers)
})

const show = async (title: string) => {
  renderPage(<ContactPage />, { route: '/contacts/:id', at: '/contacts/1' })
  await screen.findByRole('heading', { level: 1, name: title })
}
const detail = (name: string) => {
  const term = within(screen.getByRole('region', { name: 'Details' })).getByText(name, { selector: 'dt' })
  return within(term.parentElement as HTMLElement).getByRole('definition')
}
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

test('shows the details, with links to write, ring and see the organization', async () => {
  await show('Sam Patel')
  expect(within(detail('Organization')).getByRole('link', { name: 'Northwind' })).toHaveAttribute(
    'href',
    '/organizations/1',
  )
  expect(detail('Job title')).toHaveTextContent('Head of Sales')
  expect(screen.getByRole('link', { name: 'sam@northwind.com' })).toHaveAttribute('href', 'mailto:sam@northwind.com')
  expect(screen.getByRole('link', { name: '555-0100' })).toHaveAttribute('href', 'tel:555-0100')
  expect(detail('Status')).toHaveTextContent('Customer')
})

test('says None for what is missing', async () => {
  answers['/contacts/1'] = { ...contact(1, { name: 'Ada Cole' }), deals: [] } satisfies ContactDetail
  await show('Ada Cole')
  expect(detail('Organization')).toHaveTextContent('No organization')
  for (const name of ['Job title', 'Email', 'Phone']) expect(detail(name)).toHaveTextContent('None')
  expect(screen.getByText('No deals.')).toBeVisible()
})

test('lists the deals where they are the main contact, marking the late one', async () => {
  await show('Sam Patel')
  const panel = screen.getByRole('region', { name: 'Deals as main contact' })
  const [renewal, audit] = within(panel).getAllByRole('listitem')
  expect(within(renewal).getByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/5')
  expect(renewal).toHaveTextContent('Proposal$48,200Late 1 Dec 2026')
  expect(audit).toHaveTextContent('Won$10,000 10 Dec 2026')
  expect(audit).not.toHaveTextContent('Late')
})

test('shows the timeline, and an activity can be logged on the contact', async () => {
  await show('Sam Patel')
  expect(await screen.findByText('Rang about price')).toBeVisible()
  await press('Log activity')
  await userEvent.type(screen.getByLabelText(/^Description/), 'Sent the quote')
  await press('Save activity')
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]).toMatchObject({
    method: 'POST',
    path: '/activities',
    body: { contact_id: 1, description: 'Sent the quote' },
  })
})

test('an edit is saved, and the page shows it', async () => {
  await show('Sam Patel')
  await press('Edit')
  const name = screen.getByLabelText(/^Name/)
  await userEvent.clear(name)
  await userEvent.type(name, 'Samir Patel')
  answers['/contacts/1'] = { ...SAM, name: 'Samir Patel' }
  await press('Save contact')
  expect(await screen.findByRole('heading', { level: 1, name: 'Samir Patel' })).toBeVisible()
  expect(sent).toHaveLength(1)
  expect(sent[0]).toMatchObject({ method: 'PUT', path: '/contacts/1', body: { name: 'Samir Patel' } })
})

test('deleting leaves the page', async () => {
  await show('Sam Patel')
  await press('Delete')
  expect(
    await screen.findByText(/They are the main contact on 2 deals, which will be kept with no main contact/),
  ).toBeVisible()
  await press('Delete contact')
  expect(await screen.findByText('Another page')).toBeVisible()
  expect(sent).toEqual([{ method: 'DELETE', path: '/contacts/1', body: null }])
})
