import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import type { Activity } from '@/api/types'
import { Notifications } from '@/lib/notify'
import { activity, contact, deal, META, TODAY } from '@/test/data'
import { fakeApi, Refusal, renderApp, type Request } from '@/test/render'
import { FollowUps } from './FollowUps'

const OVERDUE = [
  activity(1, { description: 'Send the quote', deal_id: 9, deal_name: 'Renewal', follow_up_date: '2026-12-19' }),
  activity(2, { description: 'Call back', contact_id: 5, contact_name: 'Sam Patel', follow_up_date: '2026-12-21' }),
]
const UPCOMING = [
  activity(3, { description: 'Book a visit', deal_id: 9, deal_name: 'Renewal', follow_up_date: TODAY }),
  activity(4, { description: 'Check in', contact_id: 5, contact_name: 'Sam Patel', follow_up_date: '2027-01-05' }),
]
const REFUSED = 'This activity no longer exists'

// The messages outlive the page, so one test's would show in the next
afterEach(() => {
  toast.dismiss()
})

let answers: Record<string, unknown>
let sent: Request[]
beforeEach(() => {
  answers = {
    '/meta': META,
    '/deals': [deal(8, { name: 'Zebra crossing' }), deal(9, { name: 'Renewal' })],
    '/contacts': [contact(5, { name: 'Sam Patel' }), contact(6, { name: 'Kim Lee' })],
  }
  sent = fakeApi(answers)
})

const show = async ({
  overdue = OVERDUE,
  upcoming = UPCOMING,
}: { overdue?: Activity[]; upcoming?: Activity[] } = {}) => {
  renderApp(
    <>
      <FollowUps overdue={overdue} upcoming={upcoming} />
      <Notifications />
    </>,
  )
  await screen.findByRole('region', { name: 'Follow-ups' })
}
const group = (name: string) => screen.getByRole('list', { name: `${name} follow-ups` })
const rows = (name: string) => within(group(name)).getAllByRole('listitem')

describe('the list', () => {
  test('overdue ones say how late they are, and upcoming ones only if they are due today', async () => {
    await show()
    const [quote, callBack] = rows('Overdue')
    expect(quote).toHaveTextContent('Send the quote19 Dec 2026Renewal3 days overdue')
    expect(callBack).toHaveTextContent('Call back21 Dec 2026Sam Patel1 day overdue')
    const [visit, checkIn] = rows('Upcoming')
    expect(visit).toHaveTextContent('Book a visit22 Dec 2026RenewalToday')
    expect(checkIn).toHaveTextContent(/Check in5 Jan 2027Sam Patel$/)
  })
  test('each links to its deal or contact', async () => {
    await show()
    const links = within(group('Overdue')).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/deals/9', '/contacts/5'])
  })
  test('each group has a count, and an empty one is left out', async () => {
    await show({ upcoming: [] })
    expect(screen.getByRole('heading', { name: /^Overdue/ })).toHaveTextContent('Overdue2')
    expect(screen.queryByRole('heading', { name: /^Upcoming/ })).toBeNull()
    expect(screen.queryByText('No follow-ups.')).toBeNull()
  })
  test('says when there are none', async () => {
    await show({ overdue: [], upcoming: [] })
    expect(screen.getByText('No follow-ups.')).toBeVisible()
  })
})

describe('marking one done', () => {
  const box = () => screen.getByRole('checkbox', { name: 'Mark done: Send the quote' })

  test('saves it, says so, and moves the focus to the heading', async () => {
    await show()
    await userEvent.click(box())
    expect(await screen.findByText('Follow-up marked done')).toBeVisible()
    expect(sent).toEqual([{ method: 'POST', path: '/activities/1/done', body: { done: true } }])
    expect(screen.getByRole('heading', { name: 'Follow-ups' })).toHaveFocus()
  })
  test('that is refused gives the reason, and it can be tried again', async () => {
    answers['/activities/1/done'] = new Refusal(404, { detail: REFUSED })
    await show()
    await userEvent.click(box())
    expect(await screen.findByText(REFUSED)).toBeVisible()
    await waitFor(() => expect(box()).toBeEnabled())
    expect(box()).not.toBeChecked()
  })
})

describe('adding one', () => {
  const FOLLOW_UP_DATE = '2027-01-08'

  const openForm = async () => {
    await show()
    await userEvent.click(screen.getByRole('button', { name: 'Add follow-up' }))
    await screen.findByRole('dialog', { name: 'Add follow-up' })
  }
  const picker = (name: string) => screen.getByRole('combobox', { name: new RegExp(name) })
  const options = async (name: string) => {
    await userEvent.click(picker(name))
    return screen.findAllByRole('option')
  }
  const pick = async (list: string, name: string) => {
    await options(list)
    await userEvent.click(screen.getByRole('option', { name }))
  }
  const fill = async (description: string) => {
    await userEvent.type(screen.getByLabelText(/Description/), description)
    await userEvent.type(screen.getByLabelText(/Follow-up date/), FOLLOW_UP_DATE)
  }
  const save = () => userEvent.click(screen.getByRole('button', { name: 'Save follow-up' }))

  test('to a deal, chosen from a list in order of name', async () => {
    await openForm()
    expect((await options('Deal')).map((option) => option.textContent)).toEqual(['Renewal', 'Zebra crossing'])
    await userEvent.click(screen.getByRole('option', { name: 'Renewal' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Call' }))
    await fill('Ask about the budget')
    await save()
    expect(await screen.findByText('Follow-up added')).toBeVisible()
    expect(sent).toEqual([
      {
        method: 'POST',
        path: '/activities',
        body: {
          deal_id: 9,
          kind: 'call',
          description: 'Ask about the budget',
          follow_up_date: FOLLOW_UP_DATE,
          done: false,
        },
      },
    ])
    expect(screen.queryByRole('dialog')).toBeNull()
  })
  test('to a contact, which forgets a deal chosen first', async () => {
    await openForm()
    await pick('Deal', 'Renewal')
    await userEvent.click(screen.getByRole('radio', { name: 'Contact' }))
    expect(picker('Contact')).toHaveTextContent('Choose a contact')
    await pick('Contact', 'Kim Lee')
    await fill('Say hello')
    await save()
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0].body).toMatchObject({ contact_id: 6, kind: 'note', description: 'Say hello' })
    expect(sent[0].body).not.toHaveProperty('deal_id')
  })
  test('needs a deal or contact, a description and a date', async () => {
    await openForm()
    await save()
    expect(await screen.findByText('Choose a deal or contact')).toBeVisible()
    expect(screen.getByText('Choose a follow-up date')).toBeVisible()
    expect(screen.getByLabelText(/Description/)).toBeInvalid()
    expect(sent).toEqual([])
  })
  test('refuses a date that has gone', async () => {
    await openForm()
    await userEvent.type(screen.getByLabelText(/Follow-up date/), '2026-12-21')
    await userEvent.tab()
    expect(await screen.findByText('Choose today or later')).toBeVisible()
  })
  test('can be cancelled', async () => {
    await openForm()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(sent).toEqual([])
  })
})
