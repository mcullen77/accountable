import { useLocation } from 'react-router'

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test } from 'vitest'

import { Notifications } from '@/lib/notify'
import { contact, deal, META, organization } from '@/test/data'
import { fakeApi, renderPage, type Request } from '@/test/render'
import { DealsPage } from './DealsPage'

const RENEWAL = deal(1, {
  name: 'Renewal',
  main_contact_id: 1,
  main_contact_name: 'Sam Patel',
  stage: 'proposal',
  value_cents: 4_820_000,
  close_date: '2026-12-01',
})
const AUDIT = deal(2, {
  name: 'Audit',
  organization_id: 2,
  organization_name: 'Contoso',
  main_contact_id: 2,
  main_contact_name: 'Kim Lee',
  stage: 'won',
  value_cents: 1_000_000,
  close_date: '2026-12-10',
})
const TRAINING = deal(3, {
  name: 'Training',
  organization_id: null,
  organization_name: null,
  value_cents: 200_000,
  close_date: '2027-01-21',
})

let answers: Record<string, unknown>
let sent: Request[]
beforeEach(() => {
  answers = {
    '/meta': META,
    '/deals': [RENEWAL, AUDIT, TRAINING],
    '/organizations': [organization(1, 'Northwind'), organization(2, 'Contoso')],
    '/contacts': [contact(1, { name: 'Sam Patel', organization_id: 1 })],
    '/deals/2/delete-impact': { activities: 1, stage_changes: 2 },
  }
  sent = fakeApi(answers)
})

const Address = () => <output aria-label="Address">{useLocation().search}</output>

const show = async (at = '/deals') => {
  renderPage(
    <>
      <DealsPage />
      <Address />
      <Notifications />
    </>,
    { route: '/deals', at },
  )
  await screen.findByRole('table')
}
const rows = () => screen.getAllByRole('row').slice(1)
const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent?.trim())
const names = () => rows().map((row) => cells(row)[0])
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const filters = () => within(screen.getByRole('group', { name: 'Stage' }))
const address = () => screen.getByRole('status', { name: 'Address' }).textContent

describe('the table', () => {
  test('starts with the latest close date, and marks the late deal', async () => {
    await show()
    expect(rows().map((row) => cells(row).slice(0, -1))).toEqual([
      ['Training', 'No organization', 'None', 'New', '$2,000', '10%', '$200', '21 Jan 2027'],
      ['Audit', 'Contoso', 'Kim Lee', 'Won', '$10,000', '100%', '$10,000', '10 Dec 2026'],
      ['Renewal', 'Northwind', 'Sam Patel', 'Proposal', '$48,200', '40%', '$19,280', 'Late 1 Dec 2026'],
    ])
    expect(screen.getByRole('link', { name: 'Audit' })).toHaveAttribute('href', '/deals/2')
    expect(screen.getByRole('link', { name: 'Kim Lee' })).toHaveAttribute('href', '/contacts/2')
  })

  test.each([
    ['Name', ['Audit', 'Renewal', 'Training']],
    ['Organization', ['Audit', 'Renewal', 'Training']],
    ['Main contact', ['Audit', 'Renewal', 'Training']],
    ['Stage', ['Training', 'Renewal', 'Audit']],
    ['Value', ['Training', 'Audit', 'Renewal']],
    ['Probability', ['Training', 'Renewal', 'Audit']],
    ['Expected', ['Training', 'Audit', 'Renewal']],
    ['Close date', ['Renewal', 'Audit', 'Training']],
  ])('sorts by %s', async (heading, order) => {
    await show()
    await press(heading)
    expect(names()).toEqual(order)
  })

  test.each([
    ['train', 'Training'],
    ['no organization', 'Training'],
    ['sam', 'Renewal'],
    ['won', 'Audit'],
    ['late', 'Renewal'],
    ['10 dec', 'Audit'],
  ])('finds "%s"', async (text, found) => {
    await show()
    await userEvent.type(screen.getByRole('textbox', { name: 'Search deals' }), text)
    expect(names()).toEqual([found])
  })
})

describe('the stage filter', () => {
  test('shows the count of each stage, and keeps the choice in the address', async () => {
    await show()
    const labels = filters()
      .getAllByRole('button')
      .map((button) => button.textContent)
    expect(labels).toEqual(['All3', 'New1', 'Qualified0', 'Proposal1', 'Negotiation0', 'Won1', 'Lost0'])
    await userEvent.click(filters().getByRole('button', { name: /Proposal/ }))
    expect(names()).toEqual(['Renewal'])
    expect(address()).toBe('?stage=proposal')
    await userEvent.click(filters().getByRole('button', { name: /All/ }))
    expect(rows()).toHaveLength(3)
    expect(address()).toBe('')
  })

  test('is read from the address, and a new deal starts at that stage', async () => {
    await show('/deals?stage=won')
    expect(names()).toEqual(['Audit'])
    expect(filters().getByRole('button', { name: /Won/ })).toHaveAttribute('aria-pressed', 'true')
    await press('New deal in the table')
    expect(screen.getByRole('dialog', { name: 'New deal' })).toBeVisible()
    expect(screen.getByRole('combobox', { name: 'Stage' })).toHaveValue('won')
    await press('Cancel')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('shows every deal for a stage that does not exist', async () => {
    await show('/deals?stage=unknown')
    expect(rows()).toHaveLength(3)
    expect(filters().getByRole('button', { name: /All/ })).toHaveAttribute('aria-pressed', 'true')
  })
})

test('a row can be edited', async () => {
  await show()
  await press('Edit Renewal')
  const value = screen.getByLabelText(/^Value/)
  expect(value).toHaveValue('48200')
  await userEvent.clear(value)
  await userEvent.type(value, '50000')
  await press('Save deal')
  expect(await screen.findByText('Deal saved')).toBeInTheDocument()
  expect(sent).toHaveLength(1)
  expect(sent[0]).toMatchObject({
    method: 'PUT',
    path: '/deals/1',
    body: { name: 'Renewal', value_cents: 5_000_000, close_date: '2026-12-01', main_contact_id: 1 },
  })
})

test('a row can be deleted, after saying what goes with it', async () => {
  await show()
  await press('Delete Audit')
  expect(await screen.findByText(/^Its 1 activity and 2 stage changes will be deleted too\./)).toBeVisible()
  answers['/deals'] = [RENEWAL, TRAINING]
  await press('Delete deal')
  expect(await screen.findByText('Deal deleted')).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'DELETE', path: '/deals/2', body: null }])
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(names()).toEqual(['Training', 'Renewal']))
})
