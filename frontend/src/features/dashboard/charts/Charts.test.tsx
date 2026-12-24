import type { ReactElement } from 'react'

import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import type { Month } from '@/api/types'
import { DealsWonChart } from './DealsWonChart'
import { RevenueChart } from './RevenueChart'

const CHART_WIDTH = 600
const CHART_HEIGHT = 240
const MIDDLE = { clientX: CHART_WIDTH / 2, clientY: CHART_HEIGHT / 2 }

const MONTHS: Month[] = [
  { month: '2025-11', revenue_cents: 1_000_000, count: 1 },
  { month: '2025-12', revenue_cents: 4_820_000, count: 2 },
  { month: '2026-01', revenue_cents: 1_200_050, count: 5 },
]
const NOTHING_WON = MONTHS.map((month) => ({ ...month, revenue_cents: 0, count: 0 }))

// jsdom has no layout, and the charts draw nothing until they have a size
beforeEach(() => {
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(CHART_WIDTH)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(CHART_HEIGHT)
})
afterEach(() => {
  vi.restoreAllMocks()
})

const show = (chart: ReactElement) => render(chart).container
const drawing = (container: HTMLElement) => container.querySelector('svg')!
const labels = (container: HTMLElement) =>
  [...drawing(container).querySelectorAll('text')].map((text) => text.textContent)
const table = (name: string) =>
  within(screen.getByRole('table', { name }))
    .getAllByRole('row')
    .map((row) => row.textContent)

describe('revenue won by month', () => {
  test('is described with its total and best month, and listed for screen readers', () => {
    show(<RevenueChart months={MONTHS} />)
    expect(screen.getByText(/^Revenue won by month:/)).toHaveTextContent(
      'Revenue won by month: $70,201 in the last 12 months. The best month was Dec 2025, with $48,200.',
    )
    expect(table('Revenue won by month')).toEqual(['Nov 2025$10,000', 'Dec 2025$48,200', 'Jan 2026$12,001'])
  })
  test('labels the best month, and the year on the first month and each January', async () => {
    const chart = show(<RevenueChart months={MONTHS} />)
    expect(await screen.findByText('$48.2k')).toBeInTheDocument()
    expect(labels(chart)).toEqual(expect.arrayContaining(['Nov 25', 'Dec', 'Jan 26']))
  })
  test('has no best month when nothing was won', () => {
    show(<RevenueChart months={NOTHING_WON} />)
    expect(screen.getByText(/^Revenue won by month:/)).toHaveTextContent(/\$0 in the last 12 months\.$/)
  })
})

describe('deals won by month', () => {
  test('is described with its total and best month, and listed for screen readers', () => {
    show(<DealsWonChart months={MONTHS} />)
    expect(screen.getByText(/^Deals won by month:/)).toHaveTextContent(
      'Deals won by month: 8 deals in the last 12 months. The most in a month was 5, in Jan 2026.',
    )
    expect(table('Deals won by month')).toEqual(['Nov 20251 deal', 'Dec 20252 deals', 'Jan 20265 deals'])
  })
  test('labels each month with its initial', () => {
    const chart = show(<DealsWonChart months={MONTHS} />)
    expect(labels(chart)).toEqual(expect.arrayContaining(['N', 'D', 'J']))
  })
  test('has no best month when nothing was won', () => {
    show(<DealsWonChart months={NOTHING_WON} />)
    expect(screen.getByText(/^Deals won by month:/)).toHaveTextContent(/0 deals in the last 12 months\.$/)
  })
})

test.each([
  ['revenue', <RevenueChart key="revenue" months={MONTHS} />],
  ['deals', <DealsWonChart key="deals" months={MONTHS} />],
])('pointing at a month in the %s chart shows its exact revenue and number of deals', async (_name, element) => {
  const chart = show(element)
  expect(screen.queryByText('$48,200 from 2 deals')).toBeNull()
  fireEvent.mouseMove(drawing(chart), MIDDLE)
  expect(await screen.findByText('$48,200 from 2 deals')).toHaveTextContent('Dec 2025')
  fireEvent.mouseLeave(drawing(chart).parentElement!)
  await vi.waitFor(() => expect(screen.queryByText('$48,200 from 2 deals')).toBeNull())
})
