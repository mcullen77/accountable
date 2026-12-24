import { afterEach, expect, test, vi } from 'vitest'

import { isDarkMode, setDarkMode } from './theme'

const savedMode = () => localStorage.getItem('accountable-theme')

afterEach(() => {
  vi.restoreAllMocks()
  setDarkMode(false)
  localStorage.clear()
})

test('changes the mode and saves it, both ways', () => {
  setDarkMode(true)
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  expect(isDarkMode()).toBe(true)
  expect(savedMode()).toBe('dark')

  setDarkMode(false)
  expect(document.documentElement).not.toHaveAttribute('data-theme')
  expect(isDarkMode()).toBe(false)
  expect(savedMode()).toBe('light')
})

test('still changes the mode when it cannot be saved', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Local storage is blocked')
  })
  setDarkMode(true)
  expect(isDarkMode()).toBe(true)
  expect(savedMode()).toBeNull()
})
