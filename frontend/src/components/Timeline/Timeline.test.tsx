import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import type { ActivityOwner } from '@/api/mutations'
import type { Activity, RecordKind } from '@/api/types'
import { Notifications } from '@/lib/notify'
import { activity, META, TODAY } from '@/test/data'
import { fakeApi, Refusal, renderApp, type Request } from '@/test/render'
import { Timeline } from './Timeline'

const YESTERDAY = '2026-12-21'
const TOMORROW = '2026-12-23'
const DEAL_ID = 9
const TIMELINE = `/deals/${DEAL_ID}/timeline`
const DEAL_OWNER = { deal_id: DEAL_ID, deal_name: 'Renewal' }
const CONTACT_OWNER = { contact_id: 4, contact_name: 'Sam Patel' }

const CALL = activity(1, { ...DEAL_OWNER, kind: 'call', description: 'Spoke about price', follow_up_date: TOMORROW })
const LOST = activity(2, {
  ...DEAL_OWNER,
  kind: 'stage_change',
  description: null,
  from_stage: 'proposal',
  to_stage: 'lost',
  lost_reason: 'Too expensive',
})

let answers: Record<string, unknown>
let sent: Request[]
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T14:05:00`) })
  answers = { '/meta': META, [TIMELINE]: [CALL, LOST] }
  sent = fakeApi(answers)
})
afterEach(() => void vi.useRealTimers())

const show = (props: { kind: RecordKind; id: number; owner?: ActivityOwner }) =>
  renderApp(
    <>
      <Timeline {...props} />
      <Notifications />
    </>,
  )
const showDeal = async (activities: Activity[] = [CALL, LOST]) => {
  answers[TIMELINE] = activities
  show({ kind: 'deals', id: DEAL_ID, owner: { deal_id: DEAL_ID } })
  await screen.findByRole('heading', { name: 'Timeline' })
  if (activities.length) await screen.findAllByRole('listitem')
}
const button = (name: string) => screen.getByRole('button', { name })
const retype = async (label: RegExp, text: string) => {
  await userEvent.clear(screen.getByLabelText(label))
  await userEvent.type(screen.getByLabelText(label), text)
}
const choose = async (item: 'Edit' | 'Delete') => {
  await userEvent.click(button('Edit or delete: Spoke about price'))
  await userEvent.click(await screen.findByRole('menuitem', { name: item }))
  await screen.findByRole('dialog')
}

describe('the entries', () => {
  test('show their kind, description, time and follow-up, in the order given', async () => {
    await showDeal()
    const [call, lost] = screen.getAllByRole('listitem')
    expect(call).toHaveTextContent('Call')
    expect(call).toHaveTextContent('Spoke about price')
    expect(within(call).getByText('21 Dec 2026, 09:30')).toBeVisible()
    expect(call).toHaveTextContent('Follow up by 23 Dec 2026')
    expect(lost).toHaveTextContent('Stage change')
    expect(lost).toHaveTextContent('Moved from Proposal to Lost')
    expect(lost).toHaveTextContent('Reason: Too expensive')
    expect(lost).not.toHaveTextContent('Follow up')
  })

  test("a stage change can't be edited or deleted", async () => {
    await showDeal([LOST])
    expect(screen.getAllByRole('button').map((item) => item.textContent)).toEqual(['Log activity'])
  })

  test('say so when there are none', async () => {
    await showDeal([])
    expect(await screen.findByText('Nothing logged yet.')).toBeVisible()
  })

  test.each<{ kind: RecordKind; links: string[] }>([
    { kind: 'deals', links: [] },
    { kind: 'contacts', links: ['Renewal'] },
    { kind: 'organizations', links: ['Renewal', 'Sam Patel'] },
  ])('of $kind name $links as owners', async ({ kind, links }) => {
    answers[`/${kind}/1/timeline`] = [CALL, activity(3, CONTACT_OWNER)]
    show({ kind, id: 1 })
    await screen.findAllByRole('listitem')
    expect(screen.queryAllByRole('link').map((link) => link.textContent)).toEqual(links)
    expect(screen.queryByRole('button', { name: 'Log activity' })).toBeNull()
  })
})

describe('A8: follow-ups', () => {
  test.each([
    { follow_up_date: YESTERDAY, done: false, shown: 'Overdue', hidden: 'Upcoming' },
    { follow_up_date: TODAY, done: false, shown: 'Upcoming', hidden: 'Overdue' },
    { follow_up_date: YESTERDAY, done: true, shown: 'Done', hidden: 'Overdue' },
  ])('on $follow_up_date, done $done, says $shown', async ({ follow_up_date, done, shown, hidden }) => {
    await showDeal([{ ...CALL, follow_up_date, done }])
    expect(screen.getByText(shown)).toBeVisible()
    expect(screen.queryByText(hidden)).toBeNull()
    expect(screen.getByRole('checkbox', { name: 'Done: Spoke about price' })).toHaveProperty('checked', done)
  })

  test.each([true, false])('can be set to done %s', async (done) => {
    await showDeal([{ ...CALL, done: !done }])
    answers[TIMELINE] = [{ ...CALL, done }]
    const box = screen.getByRole('checkbox')
    await userEvent.click(box)
    await waitFor(() => expect(box).toBeEnabled())
    expect(box).toHaveProperty('checked', done)
    expect(sent).toEqual([{ method: 'POST', path: '/activities/1/done', body: { done } }])
  })

  test('go back, with a message, if the save fails', async () => {
    answers['/activities/1/done'] = new Refusal(404, { detail: 'This activity no longer exists' })
    await showDeal()
    await userEvent.click(screen.getByRole('checkbox'))
    expect(await screen.findByText('This activity no longer exists')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('checkbox')).toBeEnabled())
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })
})

describe('logging an activity', () => {
  test('starts as a note now, and saves what is typed on the deal', async () => {
    await showDeal([])
    await userEvent.click(button('Log activity'))
    expect(screen.getByRole('radio', { name: 'Note' })).toBeChecked()
    expect(screen.getByLabelText(/Date and time/)).toHaveValue(`${TODAY}T14:05`)
    expect(screen.queryByLabelText('Follow-up done')).toBeNull()
    await userEvent.click(screen.getByRole('radio', { name: 'Email' }))
    await userEvent.type(screen.getByLabelText(/Description/), 'Sent the quote')
    await userEvent.type(screen.getByLabelText(/Follow-up date/), TOMORROW)
    answers[TIMELINE] = [activity(5, { ...DEAL_OWNER, kind: 'email', description: 'Sent the quote' })]
    await userEvent.click(button('Save activity'))
    expect(await screen.findByText('Activity saved')).toBeInTheDocument()
    expect(await screen.findByText('Sent the quote')).toBeVisible()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sent).toEqual([
      {
        method: 'POST',
        path: '/activities',
        body: {
          deal_id: DEAL_ID,
          kind: 'email',
          description: 'Sent the quote',
          occurred_at: `${TODAY}T14:05`,
          follow_up_date: TOMORROW,
          done: false,
        },
      },
    ])
  })

  test('A9: says what is wrong beside each field, and sends nothing', async () => {
    await showDeal([])
    await userEvent.click(button('Log activity'))
    await retype(/Date and time/, `${TOMORROW}T09:00`)
    await userEvent.type(screen.getByLabelText(/Follow-up date/), YESTERDAY)
    await userEvent.click(button('Save activity'))
    expect(await screen.findByText('Enter a description')).toBeVisible()
    expect(screen.getByLabelText(/Date and time/)).toHaveAccessibleDescription(
      'Choose now or earlier. For something still to do, add a follow-up date',
    )
    expect(screen.getByLabelText(/Follow-up date/)).toHaveAccessibleDescription('Choose today or later')
    expect(sent).toEqual([])
  })
})

describe('editing an activity', () => {
  test('starts with what was saved, and saves the changes', async () => {
    await showDeal([{ ...CALL, follow_up_date: YESTERDAY }])
    await choose('Edit')
    expect(screen.getByRole('radio', { name: 'Call' })).toBeChecked()
    expect(screen.getByLabelText(/Description/)).toHaveValue('Spoke about price')
    expect(screen.getByLabelText(/Date and time/)).toHaveValue(`${YESTERDAY}T09:30`)
    await retype(/Description/, 'Agreed the price')
    await userEvent.click(screen.getByLabelText('Follow-up done'))
    await userEvent.click(button('Save activity'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(sent).toEqual([
      {
        method: 'PUT',
        path: '/activities/1',
        body: {
          kind: 'call',
          description: 'Agreed the price',
          occurred_at: `${YESTERDAY}T09:30`,
          follow_up_date: YESTERDAY,
          done: true,
        },
      },
    ])
  })

  test('"Follow-up done" goes when the follow-up date is removed', async () => {
    await showDeal()
    await choose('Edit')
    expect(screen.getByLabelText('Follow-up done')).toBeVisible()
    await userEvent.clear(screen.getByLabelText(/Follow-up date/))
    expect(screen.queryByLabelText('Follow-up done')).toBeNull()
  })

  test('Cancel sends nothing', async () => {
    await showDeal()
    await choose('Edit')
    await userEvent.click(button('Cancel'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sent).toEqual([])
  })
})

describe('deleting an activity', () => {
  test('asks first, then deletes it', async () => {
    await showDeal()
    await choose('Delete')
    expect(screen.getByRole('dialog', { name: 'Delete this activity?' })).toHaveAccessibleDescription(
      '"Spoke about price" will be deleted. This can\'t be undone.',
    )
    expect(sent).toEqual([])
    answers[TIMELINE] = []
    await userEvent.click(button('Delete activity'))
    expect(await screen.findByText('Activity deleted')).toBeInTheDocument()
    expect(await screen.findByText('Nothing logged yet.')).toBeVisible()
    expect(sent).toEqual([{ method: 'DELETE', path: '/activities/1', body: null }])
  })

  test('Cancel keeps it', async () => {
    await showDeal()
    await choose('Delete')
    await userEvent.click(button('Cancel'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(sent).toEqual([])
  })
})
