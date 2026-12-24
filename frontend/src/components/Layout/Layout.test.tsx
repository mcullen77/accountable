import { MemoryRouter, Route, Routes } from 'react-router'

import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'

import { useList, useToday } from '@/api/queries'
import { QueryProvider } from '@/api/QueryProvider'
import type { Meta } from '@/api/types'
import { META, organization } from '@/test/data'
import { fakeApi, Refusal } from '@/test/render'
import { Layout } from './Layout'

const MINUTE = 60_000
const MOMENT = 1_000

afterEach(() => void vi.useRealTimers())

function Content() {
  const { data } = useList('organizations')
  return (
    <p>
      {useToday()} {data?.map(({ name }) => name)}
    </p>
  )
}

const show = (at = '/') =>
  render(
    <QueryProvider>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="*" element={<Content />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryProvider>,
  )
const links = () => screen.getAllByRole('link').map((link) => link.textContent)
const withCounts = (counts: Partial<Meta['counts']>): Meta => ({ ...META, counts: { ...META.counts, ...counts } })

test.each([
  {
    title: 'every count',
    counts: { overdue_follow_ups: 8, late_deals: 5, deals: 1200, organizations: 25, contacts: 80 },
    shown: [
      'Dashboard8 overdue follow-ups',
      'Pipeline5 late deals',
      'Deals1,200 deals',
      'Organizations25 organizations',
      'Contacts80 contacts',
    ],
  },
  {
    title: 'no warnings at zero, but the records at zero',
    counts: { overdue_follow_ups: 0, late_deals: 0, deals: 0, organizations: 0, contacts: 0 },
    shown: ['Dashboard', 'Pipeline', 'Deals0 deals', 'Organizations0 organizations', 'Contacts0 contacts'],
  },
])('the sidebar shows $title', async ({ counts, shown }) => {
  fakeApi({ '/meta': withCounts(counts), '/organizations': [] })
  show()
  await screen.findByText(/2026-12-22/)
  expect(links()).toEqual(['Accountable', ...shown])
})

test.each([
  { at: '/', section: /^Dashboard/ },
  { at: '/pipeline', section: /^Pipeline/ },
  { at: '/deals/9', section: /^Deals/ },
])('at $at, $section is the current section', async ({ at, section }) => {
  fakeApi({ '/meta': META, '/organizations': [] })
  show(at)
  await screen.findByText(/2026-12-22/)
  expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName(section)
})

test('says when it cannot load, and tries again', async () => {
  const answers: Record<string, unknown> = {
    '/meta': new Refusal(500, { detail: 'The database is locked' }),
    '/organizations': [],
  }
  fakeApi(answers)
  show()
  expect(screen.getByRole('status')).toHaveTextContent('Loading')
  expect(await screen.findByRole('alert')).toHaveTextContent('This page could not be loadedThe database is locked')
  expect(links()).toEqual(['Accountable', 'Dashboard', 'Pipeline', 'Deals', 'Organizations', 'Contacts'])
  answers['/meta'] = META
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText(/2026-12-22/)).toBeVisible()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('S7: past midnight, the page has the new date and new figures', async () => {
  vi.useFakeTimers()
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
  const answers: Record<string, unknown> = { '/meta': META, '/organizations': [organization(1, 'Northwind')] }
  fakeApi(answers)
  show()
  await wait(MOMENT)
  answers['/organizations'] = [organization(1, 'Contoso')]
  await wait(MINUTE)
  expect(screen.getByText('2026-12-22 Northwind')).toBeVisible()
  answers['/meta'] = { ...META, today: '2026-12-23' }
  await wait(MINUTE + MOMENT)
  expect(screen.getByText('2026-12-23 Contoso')).toBeVisible()
})
