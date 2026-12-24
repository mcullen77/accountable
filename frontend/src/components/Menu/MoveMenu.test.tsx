import { useState } from 'react'

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'

import type { StageId } from '@/api/types'
import { Dialog } from '@/components/Dialog/Dialog'
import { MoveMenu } from './MoveMenu'

const button = () => screen.getByRole('button', { name: 'Move to' })
const show = (onMove: (stage: StageId) => void) =>
  render(<MoveMenu trigger={<button>Move to</button>} stage="proposal" onMove={onMove} />)

test('offers the other stages, in order', async () => {
  show(vi.fn())
  await userEvent.click(button())
  expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
    'New',
    'Qualified',
    'Negotiation',
    'Won',
    'Lost',
  ])
})

test('moves to the one chosen by keyboard, with focus back on the button', async () => {
  const onMove = vi.fn(() => expect(button()).toHaveFocus())
  show(onMove)
  await userEvent.tab()
  await userEvent.keyboard('{Enter}{ArrowDown}{Enter}')
  expect(onMove).toHaveBeenCalledExactlyOnceWith('qualified')
  expect(screen.queryByRole('menu')).toBeNull()
})

test('Escape closes it without moving', async () => {
  const onMove = vi.fn()
  show(onMove)
  await userEvent.click(button())
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('menu')).toBeNull()
  expect(button()).toHaveFocus()
  expect(onMove).not.toHaveBeenCalled()
})

test('a dialog opened from it gives focus back to the button', async () => {
  function Card() {
    const [moving, setMoving] = useState(false)
    return (
      <>
        <MoveMenu trigger={<button>Move to</button>} stage="new" onMove={() => setMoving(true)} />
        {moving && (
          <Dialog title="Why?" onClose={() => setMoving(false)}>
            <button>Reason</button>
          </Dialog>
        )}
      </>
    )
  }
  render(<Card />)
  await userEvent.click(button())
  await userEvent.click(screen.getByRole('menuitem', { name: 'Lost' }))
  expect(screen.getByRole('button', { name: 'Reason' })).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(button()).toHaveFocus()
})
