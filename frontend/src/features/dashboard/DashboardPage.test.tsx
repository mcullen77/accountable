import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import type { Dashboard, Month } from '@/api/types'
import { activity, META, TODAY } from '@/test/data'
import { fakeApi, Refusal, renderPage } from '@/test/render'
import { DashboardPage } from './DashboardPage'

const MORNING = new Date(`${TODAY}T09:00:00`)

const MONTHS: Month[] = [
  { month: '2026-11', revenue_cents: 6_000_000, count: 2 },
  { month: '2026-12', revenue_cents: 3_000_000, count: 1 },
]

const FIGURES: Dashboard = {
  months: MONTHS,
  revenue_won_cents: 9_000_000,
  deals_won: 3,
  open: { count: 4, value_cents: 10_000_000, expected_cents: 3_400_000, late_count: 1 },
  stages: [
    { stage: 'new', count: 0, value_cents: 0, expected_cents: 0, late_count: 0 },
    { stage: 'qualified', count: 1, value_cents: 2_500_000, expected_cents: 500_000, late_count: 0 },
    { stage: 'proposal', count: 3, value_cents: 7_500_000, expected_cents: 2_900_000, late_count: 1 },
    { stage: 'negotiation', count: 0, value_cents: 0, expected_cents: 0, late_count: 0 },
  ],
  funnel: [
    { stage: 'new', count: 8, value_cents: 20_000_000, percent: 100 },
    { stage: 'qualified', count: 7, value_cents: 19_000_000, percent: 95 },
    { stage: 'proposal', count: 6, value_cents: 15_000_000, percent: 75 },
    { stage: 'negotiation', count: 4, value_cents: 11_000_000, percent: 55 },
    { stage: 'won', count: 1, value_cents: 9_000_000, percent: 45 },
  ],
  overdue: [],
  upcoming: [],
  recent: [
    activity(1, { kind: 'call', description: 'Talked about prices', contact_id: 5, contact_name: 'Sam Patel' }),
    activity(2, {
      kind: 'stage_change',
      description: null,
      deal_id: 9,
      deal_name: 'Renewal',
      from_stage: 'proposal',
      to_stage: 'lost',
      lost_reason: 'Budget was cut',
    }),
  ],
}

let answers: Record<string, unknown>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: MORNING })
  answers = { '/meta': META, '/dashboard': FIGURES }
  fakeApi(answers)
})
afterEach(() => {
  vi.useRealTimers()
})

const open = async (changes: Partial<Dashboard> = {}) => {
  answers['/dashboard'] = { ...FIGURES, ...changes }
  renderPage(<DashboardPage />, { route: '/' })
  await screen.findByText(/Here's how sales are going/)
}
const tile = (name: string) => screen.getByText(name, { selector: 'p' }).parentElement
const tableRow = (table: string, name: RegExp) =>
  within(screen.getByRole('table', { name: table })).getByRole('row', { name })

test('greets for the time of day', async () => {
  await open()
  expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  expect(screen.getByText("Good morning. Here's how sales are going.")).toBeVisible()
})

test.each([
  ['Revenue won', '$90k', 'Last 12 months, $30k this month'],
  ['Deals won', '3', 'Last 12 months, 1 this month'],
  ['Open pipeline', '$100k', '4 deals, 1 late'],
  ['Expected revenue', '$34k', 'Value times probability of close'],
])('the %s tile shows %s', async (name, value, detail) => {
  await open()
  expect(tile(name)).toHaveTextContent(`${name}${value}${detail}`)
})

test('late deals are not mentioned when there are none', async () => {
  await open({
    open: { ...FIGURES.open, late_count: 0 },
    stages: FIGURES.stages.map((stage) => ({ ...stage, late_count: 0 })),
  })
  expect(tile('Open pipeline')).toHaveTextContent(/4 deals$/)
  expect(screen.queryByText(/\d late/)).toBeNull()
})

describe('the funnel', () => {
  const FUNNEL = 'Value that reached each stage, all deals'

  test.each([
    ['New', '$200k', '8', '100%'],
    ['Negotiation', '$110k', '4', '55%'],
    ['Won', '$90k', '1', '45%'],
  ])('%s shows its value, deals and share of New', async (stage, value, count, share) => {
    await open()
    const cells = within(tableRow(FUNNEL, new RegExp(`^${stage}`))).getAllByRole('cell')
    expect(cells.map((cell) => cell.textContent)).toEqual([`${stage}${value}`, count, share])
  })
  test('pointing at a stage gives the exact figures', async () => {
    await open()
    expect(screen.getByTitle('Won: $90,000, 1 deal, 45% of New')).toBeVisible()
  })
})

describe('the open pipeline by stage', () => {
  const PIPELINE = 'Open pipeline by stage'

  test('shows the deals, late deals, value and expected revenue of each stage, and the total', async () => {
    await open()
    expect(tableRow(PIPELINE, /^Proposal/)).toHaveTextContent('Proposal3 deals, 1 late$75k$29k')
    expect(tableRow(PIPELINE, /^Qualified/)).toHaveTextContent('Qualified1 deal$25k$5k')
    expect(tableRow(PIPELINE, /^Total/)).toHaveTextContent('Total4 deals, 1 late$100k$34k')
  })
  test('each number of deals opens the deals table for that stage', async () => {
    await open()
    const link = screen.getByRole('link', { name: '3 deals in Proposal' })
    expect(link).toHaveAttribute('href', '/deals?stage=proposal')
    await userEvent.click(link)
    expect(screen.getByText('Another page')).toBeVisible()
  })
  test('a stage with no deals has no link, and no part of the bar', async () => {
    await open()
    expect(within(tableRow(PIPELINE, /^New/)).queryByRole('link')).toBeNull()
    expect(tableRow(PIPELINE, /^New/)).toHaveTextContent('NewNo deals$0$0')
    expect(screen.getAllByTitle(/of the open value$/).map(({ title }) => title)).toEqual([
      'Qualified: $25,000, 25% of the open value',
      'Proposal: $75,000, 75% of the open value',
    ])
  })
})

describe('recent activity', () => {
  test('names the contact or deal, and says why a deal was lost', async () => {
    await open()
    const [call, move] = within(screen.getByRole('region', { name: 'Recent activity' })).getAllByRole('listitem')
    expect(call).toHaveTextContent('Talked about prices')
    expect(within(call).getByRole('link', { name: 'Sam Patel' })).toHaveAttribute('href', '/contacts/5')
    expect(move).toHaveTextContent('Moved from Proposal to Lost')
    expect(move).toHaveTextContent('Reason: Budget was cut')
    expect(within(move).getByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/9')
  })
  test('says when there is none', async () => {
    await open({ recent: [] })
    expect(screen.getByText('Nothing logged yet.')).toBeVisible()
  })
})

test('a dashboard that cannot load says so, and can be tried again', async () => {
  answers['/dashboard'] = new Refusal(500, { detail: 'The database is busy' })
  renderPage(<DashboardPage />, { route: '/' })
  expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy')
  answers['/dashboard'] = FIGURES
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await waitFor(() => expect(tile('Revenue won')).toHaveTextContent('$90k'))
})
