import { useState } from 'react'

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'

import { ConfirmDialog } from './ConfirmDialog'
import { Dialog } from './Dialog'

const button = (name: string) => screen.getByRole('button', { name })

/** A page whose button opens a dialog. The button can go while it is open, like a deleted row's. */
function Opener({ closeOnClickOutside }: { closeOnClickOutside?: boolean }) {
  const [open, setOpen] = useState(false)
  const [gone, setGone] = useState(false)
  return (
    <>
      <h1 id="page-title" tabIndex={-1}>
        Deals
      </h1>
      {!gone && <button onClick={() => setOpen(true)}>Open</button>}
      {open && (
        <Dialog title="Details" onClose={() => setOpen(false)} closeOnClickOutside={closeOnClickOutside}>
          <button onClick={() => setGone(true)}>Delete the row</button>
        </Dialog>
      )}
    </>
  )
}

const open = async (props = {}) => {
  render(<Opener {...props} />)
  await userEvent.click(button('Open'))
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeVisible()
}
// The dark area around the dialog, which has no role or name of its own
const clickOutside = () => userEvent.click(screen.getByRole('dialog').parentElement!)

describe('a dialog', () => {
  test('keeps the focus, and gives it back to the control that opened it', async () => {
    await open()
    expect(button('Delete the row')).toHaveFocus()
    await userEvent.tab()
    expect(button('Delete the row')).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(button('Open')).toHaveFocus())
  })

  test('gives focus to the page title if that control has gone', async () => {
    await open()
    await userEvent.click(button('Delete the row'))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Deals' })).toHaveFocus())
  })

  test('closes on a click outside', async () => {
    await open()
    await clickOutside()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('stays open on a click outside when that could lose what was typed', async () => {
    await open({ closeOnClickOutside: false })
    await clickOutside()
    expect(screen.getByRole('dialog')).toBeVisible()
  })
})

describe('a confirmation', () => {
  const show = (onConfirm: () => Promise<unknown>, ready?: boolean) => {
    const onClose = vi.fn()
    render(
      <ConfirmDialog
        title="Delete this deal?"
        description="Its 2 activities will be deleted."
        action="Delete deal"
        ready={ready}
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    )
    return onClose
  }

  test('says what will happen, with the focus on Cancel', async () => {
    const onConfirm = vi.fn(async () => {})
    const onClose = show(onConfirm)
    expect(screen.getByRole('dialog', { name: 'Delete this deal?' })).toHaveAccessibleDescription(
      'Its 2 activities will be deleted.',
    )
    expect(button('Cancel')).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(onClose).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  test('closes once it is done, and cannot be confirmed twice', async () => {
    let finish = () => {}
    const onConfirm = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const onClose = show(onConfirm)
    await userEvent.click(button('Delete deal'))
    expect(button('Delete deal')).toBeDisabled()
    await userEvent.click(button('Delete deal'))
    expect(onClose).not.toHaveBeenCalled()
    finish()
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  test('stays open with the reason if it fails, and can be tried again', async () => {
    const onConfirm = vi.fn(async () => {}).mockRejectedValueOnce(new Error('The database is locked'))
    const onClose = show(onConfirm)
    await userEvent.click(button('Delete deal'))
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is locked')
    expect(onClose).not.toHaveBeenCalled()
    await userEvent.click(button('Delete deal'))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(screen.queryByRole('alert')).toBeNull()
  })

  test('cannot be confirmed until its description is ready', () => {
    show(async () => {}, false)
    expect(button('Delete deal')).toBeDisabled()
    expect(button('Cancel')).toBeEnabled()
  })
})
