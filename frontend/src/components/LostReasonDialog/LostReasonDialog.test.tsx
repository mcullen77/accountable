import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'

import { LostReasonDialog } from './LostReasonDialog'

const LONGEST_REASON = 500

const show = () => {
  const actions = { onConfirm: vi.fn(), onClose: vi.fn() }
  render(<LostReasonDialog dealName="Acme renewal" {...actions} />)
  expect(screen.getByRole('dialog', { name: 'Mark Acme renewal as lost?' })).toBeVisible()
  return actions
}
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

test.each([
  { typed: ' Too expensive ', reason: 'Too expensive' },
  { typed: ' ', reason: null },
])('"$typed" gives the reason $reason', async ({ typed, reason }) => {
  const { onConfirm, onClose } = show()
  await userEvent.type(screen.getByLabelText('Reason'), typed)
  await press('Mark as lost')
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith(reason)
})

test('a reason that is too long is not accepted', async () => {
  const { onConfirm, onClose } = show()
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'x'.repeat(LONGEST_REASON + 1) } })
  await press('Mark as lost')
  expect(await screen.findByText('Use 500 characters or fewer')).toBeVisible()
  expect(onConfirm).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
})

test('Cancel leaves the deal where it was', async () => {
  const { onConfirm, onClose } = show()
  await press('Cancel')
  expect(onClose).toHaveBeenCalledOnce()
  expect(onConfirm).not.toHaveBeenCalled()
})
