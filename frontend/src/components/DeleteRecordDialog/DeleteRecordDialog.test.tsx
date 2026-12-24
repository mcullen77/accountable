import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import type { DeleteImpact, RecordKind } from '@/api/types'
import { META } from '@/test/data'
import { fakeApi, Refusal, renderApp, type Request } from '@/test/render'
import { DeleteRecordDialog } from './DeleteRecordDialog'

const onClose = vi.fn()
const onDeleted = vi.fn()
beforeEach(() => {
  onClose.mockReset()
  onDeleted.mockReset()
})

let answers: Record<string, unknown>
let sent: Request[]
const open = async (kind: RecordKind, impact: unknown) => {
  answers = { '/meta': META, [`/${kind}/3/delete-impact`]: impact }
  sent = fakeApi(answers)
  renderApp(<DeleteRecordDialog kind={kind} record={{ id: 3, name: 'Acme' }} onDeleted={onDeleted} onClose={onClose} />)
  return screen.findByRole('dialog', { name: 'Delete Acme?' })
}
const button = (name: string) => screen.getByRole('button', { name })

describe('says what will happen', () => {
  const organizations: [DeleteImpact['organizations'], string][] = [
    [{ contacts: 0, deals: 0 }, 'It has no contacts or deals.'],
    [{ contacts: 1, deals: 0 }, 'Its 1 contact will be kept without an organization.'],
    [{ contacts: 0, deals: 1 }, 'Its 1 deal will be kept without an organization, and it will lose its main contact.'],
    [
      { contacts: 0, deals: 2 },
      'Its 2 deals will be kept without an organization, and they will lose their main contact.',
    ],
    [
      { contacts: 2, deals: 1 },
      'Its 2 contacts and 1 deal will be kept without an organization, and that deal will lose its main contact.',
    ],
    [
      { contacts: 4, deals: 3 },
      'Its 4 contacts and 3 deals will be kept without an organization, and those deals will lose their main contact.',
    ],
  ]
  const contacts: [DeleteImpact['contacts'], string][] = [
    [{ deals: 0, activities: 0 }, 'They have no activities of their own.'],
    [{ deals: 0, activities: 1 }, 'Their own 1 activity will be deleted.'],
    [
      { deals: 2, activities: 5 },
      'They are the main contact on 2 deals, which will be kept with no main contact. Their own 5 activities will be deleted.',
    ],
  ]
  const deals: [DeleteImpact['deals'], string][] = [
    [{ activities: 0, stage_changes: 0 }, 'It has no activities.'],
    [{ activities: 2, stage_changes: 0 }, 'Its 2 activities will be deleted too.'],
    [{ activities: 1, stage_changes: 1 }, 'Its 1 activity and 1 stage change will be deleted too.'],
  ]
  const expectMessage = async (kind: RecordKind, { impact, message }: { impact: unknown; message: string }) => {
    const dialog = await open(kind, impact)
    await waitFor(() => expect(dialog).toHaveAccessibleDescription(`${message} This can't be undone.`))
  }

  test.each(organizations)('to an organization with %o', (impact, message) =>
    expectMessage('organizations', { impact, message }),
  )
  test.each(contacts)('to a contact with %o', (impact, message) => expectMessage('contacts', { impact, message }))
  test.each(deals)('to a deal with %o', (impact, message) => expectMessage('deals', { impact, message }))
})

test('Cancel has the focus, and deletes nothing', async () => {
  await open('deals', { activities: 0, stage_changes: 0 })
  expect(button('Cancel')).toHaveFocus()
  await userEvent.click(button('Cancel'))
  expect(onClose).toHaveBeenCalledOnce()
  expect(sent).toEqual([])
})

test('nothing can be deleted until the linked records are known', async () => {
  const dialog = await open('deals', new Refusal(500, { detail: 'The database is busy.' }))
  expect(button('Delete deal')).toBeDisabled()
  await waitFor(() => expect(dialog).toHaveAccessibleDescription("The database is busy. This can't be undone."))
  expect(button('Delete deal')).toBeDisabled()
})

test('a delete that fails says why and stays open, and can be tried again', async () => {
  await open('contacts', { deals: 0, activities: 0 })
  await waitFor(() => expect(button('Delete contact')).toBeEnabled())
  answers['/contacts/3'] = new Refusal(500, { detail: 'The database is busy' })
  await userEvent.click(button('Delete contact'))
  expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy')
  expect(onDeleted).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
  answers['/contacts/3'] = {}
  await userEvent.click(button('Delete contact'))
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(onDeleted).toHaveBeenCalledOnce()
  expect(sent).toHaveLength(2)
})
