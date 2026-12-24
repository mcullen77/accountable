import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test } from 'vitest'

import type { DealDetail } from '@/api/types'
import { Notifications } from '@/lib/notify'
import { board, contact, deal, META, organization } from '@/test/data'
import { fakeApi, Refusal, renderPage, type Request } from '@/test/render'
import { DealPage } from './DealPage'

const RENEWAL: DealDetail = {
  ...deal(9, {
    name: 'Renewal',
    main_contact_id: 1,
    main_contact_name: 'Sam Patel',
    stage: 'proposal',
    value_cents: 4_820_000,
    close_date: '2026-12-01',
  }),
  lost_reason: null,
}
const TOP_OF_NEGOTIATION = 4

let answers: Record<string, unknown>
let sent: Request[]
beforeEach(() => {
  answers = {
    '/meta': META,
    '/deals/9': RENEWAL,
    '/deals/9/timeline': [],
    '/deals/9/delete-impact': { activities: 0, stage_changes: 0 },
    '/deals/9/move': {},
    '/pipeline': board([
      RENEWAL,
      deal(TOP_OF_NEGOTIATION, { stage: 'negotiation' }),
      deal(5, { stage: 'negotiation', position: 1 }),
    ]),
    '/organizations': [organization(1, 'Northwind')],
    '/contacts': [contact(1, { name: 'Sam Patel', organization_id: 1 })],
  }
  sent = fakeApi(answers)
})

const show = async () => {
  renderPage(
    <>
      <DealPage />
      <Notifications />
    </>,
    { route: '/deals/:id', at: '/deals/9' },
  )
  await screen.findByRole('heading', { level: 1, name: 'Renewal' })
}
const details = () => {
  const panel = within(screen.getByRole('region', { name: 'Details' }))
  const values = panel.getAllByRole('definition').map((value) => value.textContent?.trim())
  return Object.fromEntries(panel.getAllByRole('term').map((term, index) => [term.textContent, values[index]]))
}
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const moveTo = async (stage: string) => {
  await press('Move to')
  await userEvent.click(await screen.findByRole('menuitem', { name: stage }))
}

describe('the details', () => {
  test('show the figures, and that the deal is late', async () => {
    await show()
    expect(details()).toEqual({
      Organization: 'Northwind',
      'Main contact': 'Sam Patel',
      Stage: 'Proposal',
      Value: '$48,200',
      'Probability of close': '40%',
      'Expected revenue': '$19,280',
      'Close date': '1 Dec 2026 Late',
    })
    expect(screen.getByRole('link', { name: 'Sam Patel' })).toHaveAttribute('href', '/contacts/1')
    expect(screen.getByRole('link', { name: 'Northwind' })).toHaveAttribute('href', '/organizations/1')
  })

  test.each([
    ['Chose a rival', 'Chose a rival'],
    [null, 'No reason given'],
  ])('of a lost deal include its reason: %s', async (lost_reason, shown) => {
    answers['/deals/9'] = { ...RENEWAL, stage: 'lost', lost_reason } satisfies DealDetail
    await show()
    expect(details()).toMatchObject({ 'Reason it was lost': shown, 'Close date': '1 Dec 2026' })
  })
})

describe('Move to', () => {
  test('offers the other stages, and puts the deal at the top of the one chosen', async () => {
    await show()
    await press('Move to')
    const stages = (await screen.findAllByRole('menuitem')).map((item) => item.textContent)
    expect(stages).toEqual(['New', 'Qualified', 'Negotiation', 'Won', 'Lost'])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Negotiation' }))
    expect(await screen.findByText('Renewal moved to Negotiation')).toBeInTheDocument()
    expect(sent).toEqual([
      {
        method: 'POST',
        path: '/deals/9/move',
        body: { stage: 'negotiation', before_deal_id: TOP_OF_NEGOTIATION, lost_reason: null },
      },
    ])
  })

  test('Lost asks for the reason first', async () => {
    await show()
    await moveTo('Lost')
    expect(await screen.findByRole('dialog', { name: 'Mark Renewal as lost?' })).toBeVisible()
    await userEvent.type(screen.getByLabelText('Reason'), 'Chose a rival')
    expect(sent).toEqual([])
    await press('Mark as lost')
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0].body).toEqual({ stage: 'lost', before_deal_id: null, lost_reason: 'Chose a rival' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  test('Lost can be cancelled, leaving the deal where it was', async () => {
    await show()
    await moveTo('Lost')
    await screen.findByRole('dialog')
    await press('Cancel')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(details()).toMatchObject({ Stage: 'Proposal' })
    expect(sent).toEqual([])
  })

  test('says so when the board cannot be read, and moves nothing', async () => {
    answers['/pipeline'] = new Refusal(500, { detail: 'The database is busy' })
    await show()
    await moveTo('Won')
    expect(await screen.findByText('Renewal was not moved. The database is busy')).toBeInTheDocument()
    expect(sent).toEqual([])
  })
})

test('can be edited', async () => {
  await show()
  await press('Edit')
  const name = screen.getByLabelText(/^Name/)
  await userEvent.type(name, ' 2027')
  await press('Save deal')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent).toHaveLength(1)
  expect(sent[0]).toMatchObject({ method: 'PUT', path: '/deals/9', body: { name: 'Renewal 2027' } })
})

test('an activity is logged on the deal', async () => {
  await show()
  await press('Log activity')
  await userEvent.type(screen.getByLabelText(/^Description/), 'Sent the quote')
  await press('Save activity')
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]).toMatchObject({ path: '/activities', body: { deal_id: 9, description: 'Sent the quote' } })
})

test('deleting leaves the page', async () => {
  await show()
  await press('Delete')
  expect(await screen.findByText(/^It has no activities\./)).toBeVisible()
  await press('Delete deal')
  expect(await screen.findByText('Another page')).toBeVisible()
  expect(sent).toEqual([{ method: 'DELETE', path: '/deals/9', body: null }])
})
