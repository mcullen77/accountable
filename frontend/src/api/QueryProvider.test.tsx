import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { useList } from './queries'
import { QueryProvider } from './QueryProvider'

// More than the wait before a second try
const LONG_ENOUGH = 10_000

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const Problem = () => <p>{useList('deals').error?.message ?? 'No problem'}</p>

const answerOf = (status: number, detail: string) => async () => new Response(JSON.stringify({ detail }), { status })
const noAnswer = async () => {
  throw new TypeError('Failed to fetch')
}

test.each([
  {
    title: 'no answer is asked for once more',
    answer: noAnswer,
    calls: 2,
    message: 'Accountable is not responding. Check that it is still running, then try again.',
  },
  { title: 'a 404 is not', answer: answerOf(404, 'It has gone'), calls: 1, message: 'It has gone' },
  { title: 'a 500 is not', answer: answerOf(500, 'It broke'), calls: 1, message: 'It broke' },
])('$title', async ({ answer, calls, message }) => {
  const fetch = vi.fn(answer)
  vi.stubGlobal('fetch', fetch)
  render(
    <QueryProvider>
      <Problem />
    </QueryProvider>,
  )
  await act(() => vi.advanceTimersByTimeAsync(LONG_ENOUGH))
  expect(screen.getByText(message)).toBeVisible()
  expect(fetch).toHaveBeenCalledTimes(calls)
})
