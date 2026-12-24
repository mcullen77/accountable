import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

import { card } from './board'
import { dialog, expect, row, test } from './fixtures'

async function check(page: Page) {
  // Colours part-way through a fade would fail the contrast check
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => null))),
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  const found = violations.map(
    ({ id, nodes }) => `${id}: ${nodes.map(({ target, failureSummary }) => `${target} ${failureSummary}`).join('\n')}`,
  )
  expect(found).toEqual([])
}

const SCREENS = {
  Dashboard: '/',
  Pipeline: '/pipeline',
  Deals: '/deals',
  Organizations: '/organizations',
  Contacts: '/contacts',
  'Loyalty scheme': '/deals/19',
  'Tidewater Logistics': '/organizations/3',
  'Rosa Delgado': '/contacts/11',
  'Not found': '/nowhere',
}

const DIALOGS: Record<string, { path: string; open: (page: Page) => Promise<void> }> = {
  'the deal form with mistakes': {
    path: '/pipeline',
    open: async (page) => {
      await page.getByRole('button', { name: 'Add deal to New' }).click()
      await dialog(page).getByRole('button', { name: 'Save deal' }).click()
      await expect(dialog(page).getByText('Enter a name')).toBeVisible()
    },
  },
  'the contact form': {
    path: '/contacts',
    open: (page) => page.getByRole('button', { name: 'New contact' }).click(),
  },
  'the organization form': {
    path: '/organizations',
    open: (page) => page.getByRole('button', { name: 'New organization' }).click(),
  },
  'the activity form': {
    path: '/deals/29',
    open: (page) => page.getByRole('button', { name: 'Log activity' }).click(),
  },
  'the follow-up form': {
    path: '/',
    open: (page) => page.getByRole('button', { name: 'Add follow-up' }).click(),
  },
  'a delete confirmation': {
    path: '/organizations/3',
    open: async (page) => {
      await page.getByRole('main').getByRole('button', { name: 'Delete', exact: true }).click()
      await expect(dialog(page).getByRole('button', { name: 'Delete organization' })).toBeEnabled()
    },
  },
  'the lost reason': {
    path: '/deals/29',
    open: async (page) => {
      await page.getByRole('button', { name: 'Move to' }).click()
      await page.getByRole('menuitem', { name: 'Lost' }).click()
    },
  },
}

// Forward enough to go round the longest dialog's controls, then some of the way back
const TABS_FORWARD = 10
const TABS_BACK = 4

for (const mode of ['light', 'dark']) {
  test.describe(`in ${mode} mode`, () => {
    test.use({
      storageState: ({ baseURL }, use) =>
        use({
          cookies: [],
          origins: [{ origin: baseURL!, localStorage: [{ name: 'accountable-theme', value: mode }] }],
        }),
    })

    for (const [title, path] of Object.entries(SCREENS)) {
      test(`L3: ${title}`, async ({ page }) => {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
        await page.waitForLoadState('networkidle')
        await expect(page.getByText('Loading', { exact: true })).toHaveCount(0)
        await expect(page.locator('html[data-theme=dark]')).toHaveCount(mode === 'dark' ? 1 : 0)
        await check(page)
      })
    }

    for (const [name, { path, open }] of Object.entries(DIALOGS)) {
      test(`L2, L3: ${name}`, async ({ page }) => {
        await page.goto(path)
        await open(page)
        await expect(dialog(page)).toBeVisible()
        await check(page)

        // Focus stays inside, both ways, and goes back when it closes
        const inside = () => page.evaluate(() => Boolean(document.activeElement?.closest('[role=dialog]')))
        for (const key of [...Array(TABS_FORWARD).fill('Tab'), ...Array(TABS_BACK).fill('Shift+Tab')]) {
          await page.keyboard.press(key)
          expect(await inside()).toBe(true)
        }
        await page.keyboard.press('Escape')
        await expect(dialog(page)).toHaveCount(0)
        await expect(page.locator('button:focus')).toHaveCount(1)
      })
    }

    test('L3: the search results, a menu and an open select', async ({ page }) => {
      await page.goto('/deals/29')
      await page.getByRole('combobox', { name: 'Search organizations, contacts and deals' }).fill('co')
      await expect(page.getByRole('option').first()).toBeVisible()
      await check(page)
      await page.keyboard.press('Escape')
      await page.getByRole('main').getByRole('button', { name: 'Edit', exact: true }).click()
      await dialog(page).getByRole('combobox', { name: 'Main contact' }).click()
      await expect(page.getByRole('option').first()).toBeVisible()
      await check(page)
    })
  })
}

test('L4: every status has a word as well as a colour', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('list', { name: 'Overdue follow-ups' }).getByText(/days? overdue/)).toHaveCount(8)
  await page.goto('/pipeline')
  await expect(card(page, 'Hospital bed frames').getByText('Late')).toBeVisible()
  await page.goto('/deals')
  await page.getByRole('textbox', { name: 'Search deals' }).fill('Hospital')
  await expect(row(page, 'Hospital bed frames').getByText('Negotiation')).toBeVisible()
  await page.goto('/contacts')
  await expect(
    page
      .locator('tbody tr')
      .first()
      .getByText(/^(Lead|Qualified|Customer)$/),
  ).toBeVisible()
})
