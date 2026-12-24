import type { Locator, Page } from '@playwright/test'

import { column, type Stage } from './board'
import { dialog, expect, openSection, test } from './fixtures'

const STAGES: Stage[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

const toggle = (page: Page) => page.getByRole('switch', { name: 'Dark mode' })

async function expectMode(page: Page, mode: 'light' | 'dark') {
  await expect(page.locator('html')).toHaveCSS('color-scheme', mode === 'dark' ? 'dark' : 'normal')
  await expect(toggle(page)).toBeChecked({ checked: mode === 'dark' })
}

const colorsOf = (part: Locator) =>
  part.evaluate((element) => {
    const { backgroundColor, color, fill } = getComputedStyle(element)
    return { backgroundColor, color, fill }
  })

test('starts light, and remembers dark mode and light mode after a reload', async ({ page }) => {
  await page.goto('/')
  await expectMode(page, 'light')
  await toggle(page).click()
  await expectMode(page, 'dark')
  await page.reload()
  await expectMode(page, 'dark')
  await toggle(page).click()
  await expectMode(page, 'light')
  await page.reload()
  await expectMode(page, 'light')
})

test('starts light even when the device is set to dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expectMode(page, 'light')
})

for (const path of ['/', '/pipeline', '/deals', '/organizations', '/contacts', '/deals/19', '/nowhere']) {
  test(`the toggle works by keyboard at ${path}`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(toggle(page)).toBeInViewport()
    // The last thing in the sidebar, after the link to Contacts
    await page
      .getByRole('navigation')
      .getByRole('link', { name: /^Contacts/ })
      .focus()
    await page.keyboard.press('Tab')
    await expect(toggle(page)).toBeFocused()
    await page.keyboard.press('Space')
    await expectMode(page, 'dark')
    await page.keyboard.press('Enter')
    await expectMode(page, 'light')
  })
}

test('the toggle can be reached in a short window', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 300 })
  await page.goto('/')
  await toggle(page).click()
  await expectMode(page, 'dark')
})

test("the page is dark before the app's own script runs", async ({ page }) => {
  await page.goto('/')
  await toggle(page).click()
  const dark = await colorsOf(page.locator('body'))

  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/assets/*.js', async (route) => {
    await held
    await route.continue()
  })
  await page.reload({ waitUntil: 'commit' })
  await expect(page.locator('body')).toHaveCSS('background-color', dark.backgroundColor)
  await expect(page.locator('#root')).toBeEmpty()
  release()
  await expectMode(page, 'dark')
})

test('changing the mode keeps a search and a filter', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: /^Won/ }).click()
  await page.getByRole('textbox', { name: 'Search deals' }).fill('Trailer')
  await toggle(page).click()
  await expectMode(page, 'dark')
  await expect(page.getByRole('textbox', { name: 'Search deals' })).toHaveValue('Trailer')
  await expect(page.getByRole('button', { name: /^Won/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('link', { name: 'Trailer tracking' })).toBeVisible()
})

test('with local storage blocked, the toggle works until a reload', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Access is denied for this document.', 'SecurityError')
      },
    }),
  )
  await page.goto('/')
  await expectMode(page, 'light')
  await toggle(page).click()
  await expectMode(page, 'dark')
  await openSection(page, 'Deals')
  await expectMode(page, 'dark')
  await page.reload()
  await expectMode(page, 'light')
})

test('stages have the same colours in both modes', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(column(page, 'lost')).toBeVisible()
  const stageColors = () =>
    Promise.all(STAGES.map((stage) => colorsOf(column(page, stage).locator('[data-stage]').first())))
  const light = await stageColors()
  expect(new Set(light.map(({ backgroundColor }) => backgroundColor)).size).toBe(STAGES.length)
  await toggle(page).click()
  await expectMode(page, 'dark')
  const fillAndText = (colors: typeof light) => colors.map(({ backgroundColor, color }) => ({ backgroundColor, color }))
  expect(fillAndText(await stageColors())).toEqual(fillAndText(light))
})

/** The colours of one of each kind of thing that follows the mode. */
async function colorsAround(page: Page) {
  await page.goto('/')
  const chartLabel = page.locator('[data-chart=revenue] svg text').first()
  await expect(chartLabel).toBeVisible()
  const onPage = {
    page: (await colorsOf(page.locator('body'))).backgroundColor,
    panel: (await colorsOf(page.getByRole('region', { name: 'Recent activity' }))).backgroundColor,
    chartLabel: (await colorsOf(chartLabel)).fill,
  }
  await page.goto('/contacts/11')
  await page.getByRole('main').getByRole('button', { name: 'Edit', exact: true }).click()
  const dialogColor = (await colorsOf(dialog(page))).backgroundColor
  await dialog(page).getByRole('button', { name: 'Save contact' }).click()
  const message = page.getByRole('listitem').filter({ hasText: 'Contact saved' })
  await expect(message).toBeVisible()
  return { ...onPage, dialog: dialogColor, message: (await colorsOf(message)).backgroundColor }
}

test('the page, panels, charts, dialogs and messages all follow the mode', async ({ page }) => {
  const light = await colorsAround(page)
  await toggle(page).click()
  await expectMode(page, 'dark')
  const dark = await colorsAround(page)
  const unchanged = Object.entries(light).filter(([part, color]) => dark[part as keyof typeof dark] === color)
  expect(unchanged).toEqual([])
})
