import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test } from 'vitest'

import type { Deal } from '@/api/types'
import { contact, deal, META, organization } from '@/test/data'
import { fakeApi, type Request, renderApp } from '@/test/render'
import { DealForm } from './DealForm'

let sent: Request[]
beforeEach(() => {
  sent = fakeApi({
    '/meta': META,
    '/organizations': [organization(1, 'Northwind'), organization(2, 'Contoso')],
    '/contacts': [
      contact(1, { name: 'Sam Patel', organization_id: 1 }),
      contact(2, { name: 'Kim Lee', organization_id: 2 }),
      contact(3, { name: 'Loner' }),
    ],
  })
})

const DEAL: Deal = deal(9, {
  stage: 'proposal',
  main_contact_id: 1,
  main_contact_name: 'Sam Patel',
  probability: 55,
  close_date: '2027-02-10',
})

const open = async (existing?: Deal, props = {}) => {
  renderApp(<DealForm deal={existing} onClose={() => {}} {...props} />)
  await screen.findByRole('dialog')
  // The lists have loaded
  if (existing) await waitFor(() => expect(picker('Organization')).toHaveTextContent('Northwind'))
}
const field = (name: RegExp) => screen.getByLabelText(name)
const picker = (name: string) => screen.getByRole('combobox', { name: new RegExp(name) })
const pick = async (list: string, name: string) => {
  await userEvent.click(picker(list))
  await userEvent.click(await screen.findByRole('option', { name }))
}
const stage = (name: string) => userEvent.selectOptions(field(/Stage/), name)

describe('P2: probability', () => {
  test('follows the stage, and a typed one is saved', async () => {
    await open()
    expect(field(/Probability/)).toHaveValue('10')
    await stage('Negotiation')
    expect(field(/Probability/)).toHaveValue('70')
    await pick('Organization', 'Northwind')
    await userEvent.type(field(/Name/), 'Renewal')
    await userEvent.type(field(/Value/), '48,200')
    await userEvent.clear(field(/Probability/))
    await userEvent.type(field(/Probability/), '85')
    await userEvent.click(screen.getByRole('button', { name: 'Save deal' }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({
      method: 'POST',
      path: '/deals',
      body: { name: 'Renewal', organization_id: 1, stage: 'negotiation', probability: 85, value_cents: 4_820_000 },
    })
  })
  test("goes back to the deal's own when its stage is chosen again", async () => {
    await open(DEAL)
    await stage('Won')
    expect(field(/Probability/)).toHaveValue('100')
    await stage('Proposal')
    expect(field(/Probability/)).toHaveValue('55')
    expect(field(/Close date/)).toHaveValue('2027-02-10')
  })
})

describe('P3: suggested close dates', () => {
  test('30 days ahead for a new deal, or today in Won and Lost', async () => {
    await open()
    expect(field(/Close date/)).toHaveValue('2027-01-21')
    await stage('Won')
    expect(field(/Close date/)).toHaveValue('2026-12-22')
    await stage('New')
    expect(field(/Close date/)).toHaveValue('2027-01-21')
  })
  test('today for a deal added straight into Lost', async () => {
    await open(undefined, { stage: 'lost' })
    expect(field(/Close date/)).toHaveValue('2026-12-22')
    expect(screen.queryByLabelText(/Reason/)).toBeNull()
  })
  test('an existing deal keeps its date between open stages', async () => {
    await open(DEAL)
    await stage('Negotiation')
    expect(field(/Close date/)).toHaveValue('2027-02-10')
    await stage('Lost')
    expect(field(/Close date/)).toHaveValue('2026-12-22')
    expect(screen.getByLabelText(/Reason/)).toBeVisible()
  })
  test('a typed date is kept between open stages, even if the deal was due today', async () => {
    await open({ ...DEAL, close_date: META.today })
    await userEvent.clear(field(/Close date/))
    await userEvent.type(field(/Close date/), '2027-02-15')
    await stage('Negotiation')
    expect(field(/Close date/)).toHaveValue('2027-02-15')
    await stage('Won')
    expect(field(/Close date/)).toHaveValue('2026-12-22')
  })
})

test('P14: a typed close date is checked again when the stage changes', async () => {
  const message = 'Choose today or later while the deal is open'
  await open(undefined, { stage: 'won' })
  await userEvent.clear(field(/Close date/))
  await userEvent.type(field(/Close date/), '2026-12-15')
  await userEvent.tab()
  expect(screen.queryByText(message)).toBeNull()
  await stage('New')
  expect(await screen.findByText(message)).toBeVisible()
  await stage('Lost')
  await waitFor(() => expect(screen.queryByText(message)).toBeNull())
  expect(field(/Close date/)).toHaveValue('2026-12-22')
})

describe('R9, R10: the main contact', () => {
  test("needs an organization first, then lists only that organization's contacts", async () => {
    await open()
    expect(picker('Main contact')).toBeDisabled()
    expect(screen.getByText('Choose an organization first')).toBeVisible()
    await pick('Organization', 'Contoso')
    await userEvent.click(picker('Main contact'))
    const names = (await screen.findAllByRole('option')).map((option) => option.textContent)
    expect(names).toEqual(['No main contact', 'Kim Lee'])
  })
  test('is cleared with a warning when the organization changes, and comes back with it', async () => {
    await open(DEAL)
    await waitFor(() => expect(picker('Main contact')).toHaveTextContent('Sam Patel'))
    expect(screen.queryByText(/will remove/)).toBeNull()
    await pick('Organization', 'Contoso')
    expect(screen.getByText('Changing the organization will remove Sam Patel as main contact.')).toBeVisible()
    expect(picker('Main contact')).toHaveTextContent('No main contact')
    await pick('Organization', 'Northwind')
    expect(screen.queryByText(/will remove/)).toBeNull()
    expect(picker('Main contact')).toHaveTextContent('Sam Patel')
  })
})

test('R6, R7: nothing is sent until the form is right, and the first mistake has the focus', async () => {
  await open()
  await userEvent.click(screen.getByRole('button', { name: 'Save deal' }))
  expect(await screen.findByText('Enter a name')).toBeVisible()
  expect(picker('Organization')).toHaveAccessibleDescription('Choose an organization')
  expect(screen.getByText('Enter a value')).toBeVisible()
  expect(field(/Name/)).toHaveFocus()
  expect(sent).toEqual([])
})
