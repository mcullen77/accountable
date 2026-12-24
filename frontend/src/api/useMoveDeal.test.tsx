import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { Notifications } from '@/lib/notify'
import { PipelinePage } from '@/features/pipeline/PipelinePage'
import { board, deal, META } from '@/test/data'
import { fakeApi, Refusal, renderPage } from '@/test/render'

const ALPHA = deal(1, { name: 'Alpha' })
const BRAVO = deal(2, { name: 'Bravo' })
const REASON = 'This deal no longer exists'

// The messages outlive the page, so one test's would show in the next
afterEach(() => {
  toast.dismiss()
})

let answers: Record<string, unknown>
beforeEach(() => {
  answers = { '/meta': META, '/pipeline': board([ALPHA, BRAVO]) }
  fakeApi(answers)
})

/** Opens the board, then holds back the answer to each move and each refresh of the board until it is let go. */
const openAndHold = async () => {
  renderPage(
    <>
      <PipelinePage />
      <Notifications />
    </>,
    { route: '/pipeline' },
  )
  await screen.findByRole('article', { name: 'Alpha' })
  const answerNow = fetch
  const held: { path: string; letGo: () => void }[] = []
  vi.stubGlobal('fetch', async (path: string, options?: RequestInit) => {
    if (path !== '/api/meta') await new Promise<void>((letGo) => held.push({ path, letGo }))
    return answerNow(path, options)
  })
  return held
}
const cardsIn = (stage: string) =>
  within(screen.getByRole('region', { name: stage }))
    .queryAllByRole('article')
    .map((article) => article.getAttribute('aria-label'))
const moveTo = async (name: string, stage: string) => {
  await userEvent.click(screen.getByRole('button', { name: `Move to another stage: ${name}` }))
  await userEvent.click(await screen.findByRole('menuitem', { name: stage }))
}
const pathsOf = (held: { path: string }[]) => held.map(({ path }) => path)

test('P9: a move and its totals show before it is saved, then the board is refreshed', async () => {
  const held = await openAndHold()
  await moveTo('Alpha', 'Negotiation')
  await waitFor(() => expect(cardsIn('Negotiation')).toEqual(['Alpha']))
  // $1,000 at 70%, up from 10%
  expect(screen.getByRole('region', { name: 'Negotiation' })).toHaveTextContent('$1k total$700 expected')
  expect(screen.getByText('Expected revenue')).toHaveTextContent('$800')
  expect(screen.queryByText('Alpha moved to Negotiation')).toBeNull()
  expect(pathsOf(held)).toEqual(['/api/deals/1/move'])

  held[0].letGo()
  expect(await screen.findByText('Alpha moved to Negotiation')).toBeVisible()
  await waitFor(() => expect(pathsOf(held)).toEqual(['/api/deals/1/move', '/api/pipeline']))
})

test('a refused move is undone at once, with the reason', async () => {
  const held = await openAndHold()
  answers['/deals/1/move'] = new Refusal(404, { detail: REASON })
  await moveTo('Alpha', 'Won')
  await waitFor(() => expect(cardsIn('Won')).toEqual(['Alpha']))
  held[0].letGo()
  expect(await screen.findByText(`Alpha was not moved. ${REASON}`)).toBeVisible()
  // The refresh is still held, so this is the undo
  expect(cardsIn('New')).toEqual(['Alpha', 'Bravo'])
  expect(cardsIn('Won')).toEqual([])
  expect(screen.getByText('Expected revenue')).toHaveTextContent('$200')
})

test('moves are sent one at a time, and only the last one refreshes the board', async () => {
  const held = await openAndHold()
  answers['/deals/1/move'] = new Refusal(404, { detail: REASON })
  await moveTo('Alpha', 'Won')
  await moveTo('Bravo', 'Qualified')
  await waitFor(() => expect(cardsIn('Qualified')).toEqual(['Bravo']))
  expect(pathsOf(held)).toEqual(['/api/deals/1/move'])

  // Undoing the first here would undo the second too
  held[0].letGo()
  await waitFor(() => expect(pathsOf(held)).toEqual(['/api/deals/1/move', '/api/deals/2/move']))
  expect(cardsIn('Qualified')).toEqual(['Bravo'])

  answers['/pipeline'] = board([ALPHA, { ...BRAVO, stage: 'qualified' }])
  held[1].letGo()
  await waitFor(() => expect(pathsOf(held).at(-1)).toBe('/api/pipeline'))
  held[2].letGo()
  await waitFor(() => expect(cardsIn('New')).toEqual(['Alpha']))
  expect(cardsIn('Qualified')).toEqual(['Bravo'])
})
