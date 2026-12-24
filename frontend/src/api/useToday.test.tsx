import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { META } from '@/test/data'
import { fakeApi } from '@/test/render'
import { useDashboard, useLoadMeta, useRefreshAtMidnight } from './queries'
import { QueryProvider } from './QueryProvider'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function Screen() {
  const { data } = useLoadMeta()
  const { dataUpdatedAt } = useDashboard()
  useRefreshAtMidnight(data?.today)
  return (
    <p>
      {data?.today} {dataUpdatedAt}
    </p>
  )
}

const MINUTE = 60_000
// Enough for the first answers to arrive, and for the ones after a refresh
const MOMENT = 1_000

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

test('S7: the date changes, and the figures refresh, when the app is left open past midnight', async () => {
  const answers = { '/meta': META, '/dashboard': {} }
  fakeApi(answers)
  render(
    <QueryProvider>
      <Screen />
    </QueryProvider>,
  )
  await wait(MOMENT)
  const before = screen.getByText(/2026-12-22/).textContent
  await wait(MINUTE)
  expect(screen.getByText(/2026-12-22/).textContent).toBe(before)
  answers['/meta'] = { ...META, today: '2026-12-23' }
  await wait(MINUTE + MOMENT)
  const after = screen.getByText(/2026-12-23/).textContent
  expect(after?.split(' ')[1]).not.toBe(before?.split(' ')[1])
})
