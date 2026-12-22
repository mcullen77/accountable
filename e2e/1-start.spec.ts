import { expect, openSection, test } from './fixtures'

test('S2, B6: opens on the dashboard, with everything filled in', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard')
  await expect(page.locator('[data-chart=revenue] .recharts-area-curve')).toBeVisible()
  await expect(page.locator('[data-chart=revenue] .recharts-area-dots circle')).toHaveCount(12)
  await expect(page.locator('[data-chart=count] .recharts-bar-rectangle')).toHaveCount(12)
  await expect(page.locator('[data-chart=funnel] polygon')).toHaveCount(5)
  await expect(page.locator('[data-chart=stages]').getByRole('link')).toHaveCount(4)
  await expect(page.getByRole('list', { name: 'Overdue follow-ups' }).getByRole('listitem')).toHaveCount(8)
  await expect(page.getByRole('list', { name: 'Upcoming follow-ups' }).getByRole('listitem')).toHaveCount(10)
  await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem')).toHaveCount(15)
})

test('S2: every other section has data', async ({ page }) => {
  await page.goto('/')
  await openSection(page, 'Pipeline')
  for (const stage of ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']) {
    await expect(page.getByRole('region', { name: stage, exact: true }).getByRole('article').first()).toBeVisible()
  }
  for (const [section, total] of [['Deals', 60], ['Organizations', 25], ['Contacts', 80]] as const) {
    await openSection(page, section)
    await expect(page.getByRole('row')).toHaveCount(26)
    await expect(page.getByText(`1-25 of ${total}`)).toBeVisible()
  }
})

test('S6: the fonts are bundled', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter(({ status }) => status === 'loaded').map(({ family }) => family.replace(/"/g, ''))
  })
  expect(new Set(loaded)).toEqual(new Set(['Instrument Sans Variable', 'Instrument Serif', 'JetBrains Mono Variable']))
})
