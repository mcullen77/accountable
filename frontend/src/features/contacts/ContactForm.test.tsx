import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import type { Contact } from '@/api/types'
import { contact, META, organization } from '@/test/data'
import { fakeApi, Refusal, renderApp, type Request } from '@/test/render'
import { ContactForm } from './ContactForm'

const SAM = contact(1, {
  name: 'Sam Patel',
  email: 'sam@northwind.com',
  phone: '555 0100',
  job_title: 'Head of Sales',
  organization_id: 1,
  organization_name: 'Northwind',
  status: 'qualified',
})
const EMAIL_MESSAGE = 'Enter a valid email, like sam@example.com'

let answers: Record<string, unknown>
let sent: Request[]
const onClose = vi.fn()
beforeEach(() => {
  onClose.mockReset()
  answers = {
    '/meta': META,
    '/organizations': [organization(1, 'Northwind'), organization(2, 'Contoso')],
  }
  sent = fakeApi(answers)
})

const open = async (existing?: Contact, organizationId?: number) => {
  renderApp(<ContactForm contact={existing} organizationId={organizationId} onClose={onClose} />)
  await screen.findByRole('dialog')
  // The list has loaded
  if (existing ?? organizationId) await waitFor(() => expect(organizationPicker()).toHaveTextContent('Northwind'))
}
const field = (name: RegExp) => screen.getByLabelText(name)
const organizationPicker = () => screen.getByRole('combobox', { name: 'Organization' })
const choose = async (name: string) => {
  await userEvent.click(organizationPicker())
  await userEvent.click(await screen.findByRole('option', { name }))
}
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save contact' }))

test('a new contact is a lead, with the organization it was started from', async () => {
  await open(undefined, 1)
  expect(field(/^Status/)).toHaveValue('lead')
  await userEvent.type(field(/^Name/), '  Kim Lee ')
  await userEvent.type(field(/^Email/), 'kim@example.com')
  await save()
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(sent).toEqual([
    {
      method: 'POST',
      path: '/contacts',
      body: {
        name: 'Kim Lee',
        email: 'kim@example.com',
        phone: null,
        job_title: null,
        organization_id: 1,
        status: 'lead',
      },
    },
  ])
})

test('an existing contact starts with its own details, and all of them are saved', async () => {
  await open(SAM)
  expect(field(/^Email/)).toHaveValue('sam@northwind.com')
  expect(field(/^Phone/)).toHaveValue('555 0100')
  expect(field(/^Job title/)).toHaveValue('Head of Sales')
  await userEvent.clear(field(/^Phone/))
  await userEvent.selectOptions(field(/^Status/), 'Customer')
  await choose('No organization')
  await save()
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(sent).toEqual([
    {
      method: 'PUT',
      path: '/contacts/1',
      body: {
        name: 'Sam Patel',
        email: 'sam@northwind.com',
        phone: null,
        job_title: 'Head of Sales',
        organization_id: null,
        status: 'customer',
      },
    },
  ])
})

describe('changing the organization of a main contact', () => {
  test.each([
    [1, 'Sam Patel is the main contact on 1 deal with Northwind.', 'remove them from that deal.'],
    [3, 'Sam Patel is the main contact on 3 deals with Northwind.', 'remove them from those deals.'],
  ])('warns when there are %i', async (count, start, end) => {
    await open({ ...SAM, main_deal_count: count })
    expect(screen.queryByRole('status')).toBeNull()
    await choose('Contoso')
    expect(screen.getByRole('status')).toHaveTextContent(`${start} Changing the organization will ${end}`)
    await choose('Northwind')
    expect(screen.queryByRole('status')).toBeNull()
  })

  test('says nothing when they have no deals', async () => {
    await open(SAM)
    await choose('Contoso')
    expect(organizationPicker()).toHaveTextContent('Contoso')
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('mistakes', () => {
  test('are shown when a field is left, and stop the save', async () => {
    await open()
    await userEvent.type(field(/^Email/), 'sam@')
    await userEvent.tab()
    expect(await screen.findByText(EMAIL_MESSAGE)).toBeVisible()
    await save()
    expect(await screen.findByText('Enter a name')).toBeVisible()
    expect(field(/^Name/)).toHaveFocus()
    expect(sent).toEqual([])
    expect(onClose).not.toHaveBeenCalled()
  })

  test('found by the API are shown beside their field, and the form stays open', async () => {
    await open(SAM)
    answers['/contacts/1'] = new Refusal(422, { detail: 'Check the form', errors: { email: EMAIL_MESSAGE } })
    await save()
    await waitFor(() => expect(field(/^Email/)).toHaveAccessibleDescription(EMAIL_MESSAGE))
    expect(field(/^Email/)).toBeInvalid()
    expect(field(/^Email/)).toHaveFocus()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(onClose).not.toHaveBeenCalled()
  })
})
