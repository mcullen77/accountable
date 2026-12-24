// Light or dark mode. index.html sets it when the page opens, with the same attribute, key and value.
const STORAGE_KEY = 'accountable-theme'
const DARK = 'dark'
const LIGHT = 'light'

export const isDarkMode = () => document.documentElement.dataset.theme === DARK

export function setDarkMode(dark: boolean) {
  if (dark) document.documentElement.dataset.theme = DARK
  else delete document.documentElement.dataset.theme
  remember(dark ? DARK : LIGHT)
}

function remember(theme: string) {
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // The browser blocks local storage, so the choice lasts until the page is reloaded
  }
}
