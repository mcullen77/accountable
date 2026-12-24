import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'

import { isDarkMode, setDarkMode } from '@/lib/theme'
import { DarkModeSwitch } from './DarkModeSwitch'

const toggle = () => screen.getByRole('switch', { name: 'Dark mode' })

afterEach(() => {
  setDarkMode(false)
  localStorage.clear()
})

test.each([
  { way: 'a click', use: () => userEvent.click(toggle()) },
  { way: 'a click on its label', use: () => userEvent.click(screen.getByText('Dark mode')) },
  { way: 'Space', use: () => userEvent.keyboard(' ') },
  { way: 'Enter', use: () => userEvent.keyboard('{Enter}') },
])('$way turns dark mode on and off', async ({ use }) => {
  render(<DarkModeSwitch />)
  expect(toggle()).not.toBeChecked()
  toggle().focus()

  await use()
  expect(toggle()).toBeChecked()
  expect(isDarkMode()).toBe(true)

  await use()
  expect(toggle()).not.toBeChecked()
  expect(isDarkMode()).toBe(false)
})

test('starts on if the page opened in dark mode', () => {
  setDarkMode(true)
  render(<DarkModeSwitch />)
  expect(toggle()).toBeChecked()
})
