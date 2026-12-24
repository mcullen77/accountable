import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import type { Deal } from '@/api/types'
import { STAGE_IDS } from '@/lib/rules'
import { PipelinePage } from '@/features/pipeline/PipelinePage'
import { board, deal, META } from '@/test/data'
import { fakeApi, renderPage, type Request } from '@/test/render'

const ALPHA = deal(1, { name: 'Alpha' })
const BRAVO = deal(2, { name: 'Bravo' })
const CHARLIE = deal(3, { name: 'Charlie', stage: 'qualified' })
const DELTA = deal(4, { name: 'Delta', stage: 'negotiation' })
const DEALS = [ALPHA, BRAVO, CHARLIE, DELTA]

let answers: Record<string, unknown>
let sent: Request[]
beforeEach(() => {
  answers = { '/meta': META, '/pipeline': board(DEALS) }
  sent = fakeApi(answers)
})

const open = async () => {
  renderPage(<PipelinePage />, { route: '/pipeline' })
  await screen.findByRole('article', { name: 'Alpha' })
}
const cardsIn = (stage: string) =>
  within(screen.getByRole('region', { name: stage }))
    .queryAllByRole('article')
    .map((article) => article.getAttribute('aria-label'))
/** What the API answers once a move is saved. */
const willBe = (deals: Deal[]) => (answers['/pipeline'] = board(deals))

describe('by keyboard', () => {
  const grip = (name: string) => screen.getByRole('button', { name: `Pick up ${name}` })
  const pickUp = async (name: string) => {
    grip(name).focus()
    await userEvent.keyboard('[Space]')
    await screen.findByText(new RegExp(`^Picked up ${name}`))
  }
  const press = async (key: string, announcement: string) => {
    await userEvent.keyboard(`[${key}]`)
    expect(await screen.findByText(announcement)).toBeInTheDocument()
  }

  test('the handle says how', async () => {
    await open()
    expect(grip('Alpha')).toHaveAccessibleDescription(/^Press Space to pick up the card, the arrow keys to move it/)
  })
  test('the arrow keys move a card within and between columns, and Space drops it', async () => {
    await open()
    await pickUp('Alpha')
    expect(screen.getByText('Picked up Alpha. It is in New, place 1 of 2.')).toBeInTheDocument()
    await press('ArrowDown', 'Alpha is in New, place 2 of 2.')
    await press('ArrowRight', 'Alpha is in Qualified, place 2 of 2.')
    await press('ArrowUp', 'Alpha is in Qualified, place 1 of 2.')
    expect(sent).toEqual([])
    willBe([BRAVO, { ...ALPHA, stage: 'qualified' }, CHARLIE, DELTA])
    await press('Space', 'Alpha was dropped in Qualified, place 1 of 2.')
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toEqual({
      method: 'POST',
      path: '/deals/1/move',
      body: { stage: 'qualified', before_deal_id: 3, lost_reason: null },
    })
    expect(cardsIn('Qualified')).toEqual(['Alpha', 'Charlie'])
    await waitFor(() => expect(grip('Alpha')).toHaveFocus())
  })
  test('a card can be reordered in its column', async () => {
    await open()
    await pickUp('Alpha')
    await press('ArrowDown', 'Alpha is in New, place 2 of 2.')
    willBe([BRAVO, ALPHA, CHARLIE, DELTA])
    await press('Space', 'Alpha was dropped in New, place 2 of 2.')
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0].body).toMatchObject({ stage: 'new', before_deal_id: null })
    expect(cardsIn('New')).toEqual(['Bravo', 'Alpha'])
    await waitFor(() => expect(grip('Alpha')).toHaveFocus())
  })
  test('Escape puts the card back', async () => {
    await open()
    await pickUp('Alpha')
    await press('ArrowRight', 'Alpha is in Qualified, place 1 of 2.')
    await press('Escape', 'Alpha is back where it was.')
    expect(cardsIn('New')).toEqual(['Alpha', 'Bravo'])
    await waitFor(() => expect(grip('Alpha')).toHaveFocus())
    expect(sent).toEqual([])
  })
  test('a card dropped where it began is not saved, and stops at the edge of the board', async () => {
    await open()
    await pickUp('Alpha')
    await userEvent.keyboard('[ArrowLeft][ArrowUp]')
    await press('Space', 'Alpha is back where it was.')
    await waitFor(() => expect(grip('Alpha')).toHaveFocus())
    expect(sent).toEqual([])
  })

  describe('into Lost', () => {
    const dropInLost = async () => {
      await open()
      await pickUp('Delta')
      await press('ArrowRight', 'Delta is in Won, place 1 of 1.')
      await press('ArrowRight', 'Delta is in Lost, place 1 of 1.')
      await userEvent.keyboard('[Space]')
      await screen.findByRole('dialog', { name: 'Mark Delta as lost?' })
    }

    test('asks for a reason before it is saved', async () => {
      await dropInLost()
      expect(sent).toEqual([])
      await userEvent.type(screen.getByLabelText('Reason'), 'Too dear')
      willBe([ALPHA, BRAVO, CHARLIE, { ...DELTA, stage: 'lost' }])
      await userEvent.click(screen.getByRole('button', { name: 'Mark as lost' }))
      await waitFor(() => expect(sent).toHaveLength(1))
      expect(sent[0].body).toEqual({ stage: 'lost', before_deal_id: null, lost_reason: 'Too dear' })
      await waitFor(() => expect(grip('Delta')).toHaveFocus())
      expect(cardsIn('Lost')).toEqual(['Delta'])
    })
    test('goes back if that is cancelled', async () => {
      await dropInLost()
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      await waitFor(() => expect(grip('Delta')).toHaveFocus())
      expect(cardsIn('Negotiation')).toEqual(['Delta'])
      expect(sent).toEqual([])
    })
  })
})

describe('by mouse', () => {
  const COLUMN = { width: 200, height: 1000 }
  const CARD = { width: 200, height: 80 }
  const FIRST_CARD_TOP = 100
  const CARD_STEP = 100
  const OFF_THE_BOARD = { clientX: 5000, clientY: 5000 }

  /** Columns side by side, each with its cards one below another, as in a browser. */
  const boxOf = (element: Element) => {
    const column = element.closest<HTMLElement>('[data-column]')
    if (column) {
      const left = STAGE_IDS.findIndex((stage) => stage === column.dataset.column) * COLUMN.width
      if (element === column) return new DOMRect(left, 0, COLUMN.width, COLUMN.height)
      const place = [...column.querySelectorAll('[data-card]')].indexOf(element)
      if (place >= 0) return new DOMRect(left, FIRST_CARD_TOP + place * CARD_STEP, CARD.width, CARD.height)
    }
    // The copy that follows the pointer is placed by the drag library
    const style = element.parentElement?.style
    const [left, top] = [style?.left, style?.top].map((length) => parseFloat(length ?? '') || 0)
    return new DOMRect(left, top, CARD.width, CARD.height)
  }

  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return boxOf(this)
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const card = (name: string) => screen.getByRole('article', { name })
  const middleOf = (element: Element) => {
    const { left, top, width, height } = element.getBoundingClientRect()
    return { clientX: left + width / 2, clientY: top + height / 2 }
  }
  const BUTTON = { isPrimary: true, button: 0 }
  const NUDGE = 10

  const lift = async (name: string) => {
    const start = middleOf(card(name))
    fireEvent.pointerDown(card(name), { ...BUTTON, ...start })
    fireEvent.pointerMove(document, { ...BUTTON, ...start, clientY: start.clientY + NUDGE })
    await screen.findByText(new RegExp(`^Picked up ${name}`))
  }
  const dragTo = (point: { clientX: number; clientY: number }) =>
    fireEvent.pointerMove(document, { ...BUTTON, ...point })
  const letGo = () => fireEvent.pointerUp(document, BUTTON)

  test('a card dropped on another column is saved there, above the card it is over', async () => {
    await open()
    await lift('Alpha')
    const target = middleOf(card('Charlie'))
    dragTo({ ...target, clientY: target.clientY - NUDGE })
    await waitFor(() => expect(cardsIn('Qualified')).toEqual(['Alpha', 'Charlie']))
    willBe([BRAVO, { ...ALPHA, stage: 'qualified' }, CHARLIE, DELTA])
    letGo()
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0].body).toEqual({ stage: 'qualified', before_deal_id: 3, lost_reason: null })
    expect(cardsIn('Qualified')).toEqual(['Alpha', 'Charlie'])
  })
  test('a card dropped on another in its column takes its place', async () => {
    await open()
    await lift('Alpha')
    dragTo(middleOf(card('Bravo')))
    willBe([BRAVO, ALPHA, CHARLIE, DELTA])
    letGo()
    expect(await screen.findByText('Alpha was dropped in New, place 2 of 2.')).toBeInTheDocument()
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0].body).toEqual({ stage: 'new', before_deal_id: null, lost_reason: null })
  })
  test('a card let go off the board goes back', async () => {
    await open()
    await lift('Alpha')
    dragTo(OFF_THE_BOARD)
    letGo()
    expect(await screen.findByText('Alpha is back where it was.')).toBeInTheDocument()
    expect(cardsIn('New')).toEqual(['Alpha', 'Bravo'])
    expect(sent).toEqual([])
  })
  test('a press on the open "Move to" menu does not pick the card up', async () => {
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Move to another stage: Alpha' }))
    const item = await screen.findByRole('menuitem', { name: 'Won' })
    fireEvent.pointerDown(item, { ...BUTTON, clientX: 0, clientY: 0 })
    dragTo(OFF_THE_BOARD)
    expect(screen.queryByText(/^Picked up/)).toBeNull()
  })
})
