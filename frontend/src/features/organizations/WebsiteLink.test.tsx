import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'

import { WebsiteLink } from './WebsiteLink'

test.each([
  ['https://northwind.com', 'northwind.com'],
  ['http://northwind.com/', 'northwind.com'],
  ['HTTPS://northwind.com/shop/', 'northwind.com/shop'],
])('%s is shown as %s, and opens in a new tab', (url, text) => {
  render(<WebsiteLink url={url} />)
  const link = screen.getByRole('link', { name: text })
  expect(link).toHaveAttribute('href', url)
  expect(link).toHaveAttribute('target', '_blank')
})
