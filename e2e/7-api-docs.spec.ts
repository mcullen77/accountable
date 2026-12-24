import { expect, test, TODAY } from './fixtures'

// Like every test, this fails if the page asks another host for anything
test('S6: the API can be read about and tried, with no internet connection', async ({ page }) => {
  await page.goto('/api/docs')
  await expect(page.getByRole('heading', { name: /Accountable/ })).toBeVisible()
  await page
    .getByRole('button', { name: /GET \/api\/meta/i })
    .first()
    .click()
  await page.getByRole('button', { name: 'Try it out' }).click()
  const [answer] = await Promise.all([
    page.waitForResponse('**/api/meta'),
    page.getByRole('button', { name: 'Execute' }).click(),
  ])
  expect(answer.status()).toBe(200)
  await expect(page.getByText(`"today": "${TODAY}"`).first()).toBeVisible()
})
