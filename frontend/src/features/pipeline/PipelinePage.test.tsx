import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import type { Deal } from '@/api/types'
import { Notifications } from '@/lib/notify'
import { board, deal, META } from '@/test/data'
import { fakeApi, Refusal, renderPage, type Request } from '@/test/render'
import { PipelinePage } from './PipelinePage'

const ACME = deal(1, {
  name: 'Acme renewal',
  value_cents: 4_820_000,
  main_contact_id: 5,
  main_contact_name: 'Sam Patel',
})
const LATE = deal(2, { name: 'Bright signs', close_date: '2026-12-21' })
const ORPHAN = deal(3, { name: 'Cedar desks', stage: 'proposal', organization_id: null, organization_name: null })
const WON = deal(4, { name: 'Delta fleet', stage: 'won', close_date: '2026-12-01' })
const DEALS = [ACME, LATE, ORPHAN, WON]

// The messages outlive the page, so one test's would show in the next
afterEach(() => {
  toast.dismiss()
})

let answers: Record<string, unknown>
let sent: Request[]
beforeEach(() => {
  answers = { '/meta': META, '/pipeline': board(DEALS), '/organizations': [], '/contacts': [] }
  sent = fakeApi(answers)
})

const show = () =>
  renderPage(
    <>
      <PipelinePage />
      <Notifications />
    </>,
    { route: '/pipeline' },
  )
const open = async () => {
  show()
  await screen.findByRole('article', { name: ACME.name })
}
const column = (name: string) => screen.getByRole('region', { name })
const card = (name: string) => screen.getByRole('article', { name })
const cardsIn = (name: string) =>
  within(column(name))
    .queryAllByRole('article')
    .map((article) => article.getAttribute('aria-label'))
const moveButton = (name: string) => screen.getByRole('button', { name: `Move to another stage: ${name}` })
const moveTo = async (name: string, stage: string) => {
  await userEvent.click(moveButton(name))
  await userEvent.click(await screen.findByRole('menuitem', { name: stage }))
}
/** What the API answers once a move is saved. */
const willBe = (deals: Deal[]) => (answers['/pipeline'] = board(deals))

describe('the board', () => {
  test('shows the open value and expected revenue above it', async () => {
    await open()
    // Won and Lost are left out
    expect(screen.getByText('Open value')).toHaveTextContent('$50.2k')
    expect(screen.getByText('Expected revenue')).toHaveTextContent('$5.3k')
  })
  test('has a column for each stage, with its number of deals, value and expected revenue', async () => {
    await open()
    const names = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(names).toEqual(['New2', 'Qualified0', 'Proposal1', 'Negotiation0', 'Won1', 'Lost0'])
    expect(column('New')).toHaveTextContent('$49.2k total$4.9k expected')
    expect(column('Won')).toHaveTextContent('$1k in 90 days$1k expected')
  })
  test('a card shows the deal, and links to it', async () => {
    await open()
    expect(card(ACME.name)).toHaveTextContent('Acme renewalNorthwindSam Patel$48,20021 Jan 2027')
    expect(screen.getByRole('link', { name: ACME.name })).toHaveAttribute('href', '/deals/1')
  })
  test('a card says when there is no organization or main contact', async () => {
    await open()
    expect(card(ORPHAN.name)).toHaveTextContent('No organizationNo main contact')
  })
  test('only open deals past their close date are late', async () => {
    await open()
    expect(within(card(LATE.name)).getByText('Late')).toBeVisible()
    expect(screen.getAllByText('Late')).toHaveLength(1)
  })
  test('that cannot load says so', async () => {
    answers['/pipeline'] = new Refusal(500, { detail: 'The database is busy' })
    show()
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy')
  })
})

test('"Add deal" starts a deal at that stage', async () => {
  await open()
  await userEvent.click(screen.getByRole('button', { name: 'Add deal to Proposal' }))
  await screen.findByRole('dialog')
  expect(screen.getByLabelText(/Stage/)).toHaveValue('proposal')
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

describe('the "Move to" menu', () => {
  test('offers the other stages', async () => {
    await open()
    await userEvent.click(moveButton(ORPHAN.name))
    const names = (await screen.findAllByRole('menuitem')).map((item) => item.textContent)
    expect(names).toEqual(['New', 'Qualified', 'Negotiation', 'Won', 'Lost'])
  })
  test('puts the deal at the top of its new column, and keeps the focus on its button', async () => {
    await open()
    willBe([{ ...ORPHAN, stage: 'new' }, ACME, LATE, WON])
    await moveTo(ORPHAN.name, 'New')
    expect(await screen.findByText('Cedar desks moved to New')).toBeVisible()
    expect(cardsIn('New')).toEqual([ORPHAN.name, ACME.name, LATE.name])
    expect(sent).toEqual([
      { method: 'POST', path: '/deals/3/move', body: { stage: 'new', before_deal_id: 1, lost_reason: null } },
    ])
    await waitFor(() => expect(moveButton(ORPHAN.name)).toHaveFocus())
  })
  test('moves into an empty column', async () => {
    await open()
    willBe([{ ...ACME, stage: 'qualified' }, LATE, ORPHAN, WON])
    await moveTo(ACME.name, 'Qualified')
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0].body).toMatchObject({ stage: 'qualified', before_deal_id: null })
    expect(cardsIn('Qualified')).toEqual([ACME.name])
    await waitFor(() => expect(moveButton(ACME.name)).toHaveFocus())
  })
})

describe('moving to Lost', () => {
  const askWhy = async () => {
    await open()
    await moveTo(ACME.name, 'Lost')
    await screen.findByRole('dialog', { name: 'Mark Acme renewal as lost?' })
  }
  const confirm = () => userEvent.click(screen.getByRole('button', { name: 'Mark as lost' }))

  test.each([
    ['sends the reason', 'Budget was cut', 'Budget was cut'],
    ['needs no reason', '', null],
  ])('%s', async (_name, typed, reason) => {
    await askWhy()
    expect(sent).toEqual([])
    if (typed) await userEvent.type(screen.getByLabelText('Reason'), typed)
    willBe([{ ...ACME, stage: 'lost' }, LATE, ORPHAN, WON])
    await confirm()
    expect(await screen.findByText('Acme renewal moved to Lost')).toBeVisible()
    expect(sent[0].body).toEqual({ stage: 'lost', before_deal_id: null, lost_reason: reason })
    expect(cardsIn('Lost')).toEqual([ACME.name])
    await waitFor(() => expect(moveButton(ACME.name)).toHaveFocus())
  })
  test('that is cancelled leaves the deal where it was', async () => {
    await askWhy()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(moveButton(ACME.name)).toHaveFocus())
    expect(cardsIn('New')).toEqual([ACME.name, LATE.name])
    expect(sent).toEqual([])
  })
})
