import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { META } from '../test/data'
import { fakeApi } from '../test/render'
import { dashboardQuery, makeQueryClient, metaQuery, useRefreshAtMidnight } from './queries'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function Screen() {
  const { data } = useQuery(metaQuery)
  const { dataUpdatedAt } = useQuery(dashboardQuery)
  useRefreshAtMidnight(data?.today)
  return (
    <p>
      {data?.today} {dataUpdatedAt}
    </p>
  )
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

test('S7: the date changes, and the figures refresh, when the app is left open past midnight', async () => {
  const answers = { '/meta': META, '/dashboard': {} }
  fakeApi(answers)
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <Screen />
    </QueryClientProvider>,
  )
  await wait(10)
  const before = screen.getByText(/2026-12-22/).textContent
  await wait(60_000)
  expect(screen.getByText(/2026-12-22/).textContent).toBe(before)
  answers['/meta'] = { ...META, today: '2026-12-23' }
  await wait(61_000)
  const after = screen.getByText(/2026-12-23/).textContent
  expect(after?.split(' ')[1]).not.toBe(before?.split(' ')[1])
})
