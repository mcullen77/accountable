import { Link, MemoryRouter, Route, Routes } from 'react-router'

import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'

import { QueryProvider } from '@/api/QueryProvider'
import { Layout } from '@/components/Layout/Layout'
import { META } from '@/test/data'
import { fakeApi } from '@/test/render'
import { Page } from './Page'

const scrollTo = vi.fn()
beforeEach(() => {
  scrollTo.mockClear()
  vi.stubGlobal('scrollTo', scrollTo)
  fakeApi({ '/meta': META, '/organizations': [], '/contacts': [] })
})

const show = async () => {
  render(
    <QueryProvider>
      <MemoryRouter initialEntries={['/first']}>
        <Routes>
          <Route element={<Layout />}>
            <Route
              path="first"
              element={
                <Page title="First">
                  <Link to="/second">Go to the second</Link>
                </Page>
              }
            />
            <Route path="second" element={<Page title="Second">Second content</Page>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryProvider>,
  )
  await screen.findByRole('heading', { name: 'First' })
}

test('following a link starts at the top of the new page, on its title', async () => {
  await show()
  expect(document.title).toBe('First - Accountable')
  scrollTo.mockClear()
  await userEvent.click(screen.getByRole('link', { name: 'Go to the second' }))
  expect(screen.getByRole('main')).toHaveTextContent('Second content')
  expect(screen.getByRole('heading', { name: 'Second' })).toHaveFocus()
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0)
  expect(document.title).toBe('Second - Accountable')
})

test('"New deal" opens the deal form, and Cancel goes back to the button', async () => {
  await show()
  const newDeal = screen.getByRole('button', { name: 'New deal' })
  await userEvent.click(newDeal)
  expect(await screen.findByRole('dialog', { name: 'New deal' })).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() => expect(newDeal).toHaveFocus())
})
