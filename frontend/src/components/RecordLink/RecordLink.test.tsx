import { MemoryRouter } from 'react-router'

import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'

import { activity } from '@/test/data'
import { OrganizationLink, OwnerLink, RecordLink } from './RecordLink'

const DEAL = { deal_id: 5, deal_name: 'Renewal' }
const CONTACT = { contact_id: 2, contact_name: 'Kim Lee' }

test.each([
  ['a deal', DEAL, 'Renewal', '/deals/5'],
  ['a contact', CONTACT, 'Kim Lee', '/contacts/2'],
])('an activity on %s links to it', (_owner, values, name, address) => {
  render(<OwnerLink activity={activity(1, values)} />, { wrapper: MemoryRouter })
  expect(screen.getByRole('link', { name })).toHaveAttribute('href', address)
})

test.each([
  ['None', <RecordLink key="contact" kind="contacts" id={null} name={null} />],
  [
    'No organization',
    <OrganizationLink key="organization" record={{ organization_id: null, organization_name: null }} />,
  ],
])('says "%s" with no link when there is no record', (text, link) => {
  render(link, { wrapper: MemoryRouter })
  expect(screen.getByText(text)).toBeVisible()
  expect(screen.queryByRole('link')).toBeNull()
})
