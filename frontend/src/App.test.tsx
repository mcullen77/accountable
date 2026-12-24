import { MemoryRouter } from 'react-router'

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'

import { QueryProvider } from '@/api/QueryProvider'
import type { Dashboard } from '@/api/types'
import { STAGE_IDS, totalsOf } from '@/lib/rules'
import { board, contact, deal, META, organization } from '@/test/data'
import { fakeApi } from '@/test/render'
import { App } from './App'

const NOTHING = { ...totalsOf([]), late_count: 0 }
const EMPTY_DASHBOARD: Dashboard = {
  months: [{ month: '2026-12', revenue_cents: 0, count: 0 }],
  revenue_won_cents: 0,
  deals_won: 0,
  open: NOTHING,
  stages: STAGE_IDS.slice(0, 4).map((stage) => ({ stage, ...NOTHING })),
  funnel: STAGE_IDS.slice(0, 5).map((stage) => ({ stage, count: 0, value_cents: 0, percent: 0 })),
  overdue: [],
  upcoming: [],
  recent: [],
}
const RENEWAL = deal(9, { name: 'Renewal' })
const NORTHWIND = organization(1, 'Northwind')
const SAM = contact(4, { name: 'Sam Patel' })

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  fakeApi({
    '/meta': META,
    '/dashboard': EMPTY_DASHBOARD,
    '/pipeline': board([RENEWAL]),
    '/deals': [RENEWAL],
    '/deals/9': { ...RENEWAL, lost_reason: null },
    '/deals/9/timeline': [],
    '/organizations': [NORTHWIND],
    '/organizations/1': { ...NORTHWIND, contacts: [], deals: [] },
    '/organizations/1/timeline': [],
    '/contacts': [SAM],
    '/contacts/4': { ...SAM, deals: [] },
    '/contacts/4/timeline': [],
  })
})

const visit = (address: string) =>
  render(
    <QueryProvider>
      <MemoryRouter initialEntries={[address]}>
        <App />
      </MemoryRouter>
    </QueryProvider>,
  )
const content = async (text: string | RegExp) => within(await screen.findByRole('main')).findAllByText(text)

test.each([
  { address: '/', title: 'Dashboard', text: /Here's how sales are going/ },
  { address: '/pipeline', title: 'Pipeline', text: 'Renewal' },
  { address: '/deals', title: 'Deals', text: 'Renewal' },
  { address: '/deals/9', title: 'Renewal', text: 'Timeline' },
  { address: '/organizations', title: 'Organizations', text: 'Northwind' },
  { address: '/organizations/1', title: 'Northwind', text: 'Timeline' },
  { address: '/contacts', title: 'Contacts', text: 'Sam Patel' },
  { address: '/contacts/4', title: 'Sam Patel', text: 'Timeline' },
  { address: '/nowhere', title: 'Not found', text: 'There is no page at this address.' },
])('$address shows $title', async ({ address, title, text }) => {
  visit(address)
  expect((await content(text)).length).toBeGreaterThan(0)
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title)
})

test('the sidebar moves between the sections', async () => {
  visit('/deals')
  await content('Renewal')
  await userEvent.click(screen.getByRole('link', { name: /^Contacts/ }))
  expect(await content('Sam Patel')).toHaveLength(1)
  expect(screen.getByRole('heading', { level: 1, name: 'Contacts' })).toHaveFocus()
})
