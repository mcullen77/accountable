import type { ReactNode } from 'react'

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'

import { ContactPage } from '@/features/contacts/ContactPage'
import { DealPage } from '@/features/deals/DealPage'
import { OrganizationPage } from '@/features/organizations/OrganizationPage'
import { contact, META } from '@/test/data'
import { fakeApi, Refusal, renderPage } from '@/test/render'

// jsdom can't scroll, and a new page starts from its top
beforeEach(() => void vi.stubGlobal('scrollTo', vi.fn()))

const show = (kind: string, page: ReactNode) => renderPage(page, { route: `/${kind}/:id`, at: `/${kind}/7` })

test.each([
  { kind: 'organizations', noun: 'organization', page: <OrganizationPage />, status: 404 },
  { kind: 'contacts', noun: 'contact', page: <ContactPage />, status: 404 },
  { kind: 'deals', noun: 'deal', page: <DealPage />, status: 404 },
  { kind: 'deals', noun: 'deal', page: <DealPage />, status: 422 },
])('a missing $noun ($status) shows "Not found", with a way back', async ({ kind, noun, page, status }) => {
  fakeApi({ '/meta': META, [`/${kind}/7`]: new Refusal(status, { detail: 'No such record' }) })
  show(kind, page)
  expect(await screen.findByRole('heading', { level: 1, name: 'Not found' })).toBeVisible()
  expect(screen.getByText(`That ${noun} no longer exists.`)).toBeVisible()
  expect(screen.getByRole('link', { name: `See all ${kind}` })).toHaveAttribute('href', `/${kind}`)
})

test('a record that fails to load can be tried again', async () => {
  const answers: Record<string, unknown> = {
    '/meta': META,
    '/contacts/7': new Refusal(500, { detail: 'The database is busy' }),
    '/contacts/7/timeline': [],
  }
  fakeApi(answers)
  show('contacts', <ContactPage />)
  expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy')
  answers['/contacts/7'] = { ...contact(7, { name: 'Sam Patel' }), deals: [] }
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Sam Patel' })).toBeVisible()
})
