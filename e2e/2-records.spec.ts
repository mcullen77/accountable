import type { Page } from '@playwright/test'

import type { DealDetail, DeleteImpact, OrganizationDetail } from '../frontend/src/api/types'
import { type App, choose, columnText, detail, dialog, expect, openSection, row, save, test } from './fixtures'

/** Search, sort, cancel a delete, then check changes survive a refresh and a restart. The same for all three tables. */
async function useTable({ page, app }: { page: Page; app: App }, { name, noun }: { name: string; noun: string }) {
  const search = page.getByRole('textbox', { name: `Search ${noun}s` })
  await search.fill(name.toUpperCase())
  await expect(page.getByText('1-1 of 1')).toBeVisible()
  await expect(row(page, name)).toBeVisible()
  await search.fill('zzz')
  await expect(page.getByText(`No ${noun}s match 'zzz'.`)).toBeVisible()
  await page.getByRole('button', { name: 'Clear search' }).click()

  const heading = page.getByRole('columnheader', { name: 'Name' })
  if ((await heading.getAttribute('aria-sort')) !== 'ascending') await heading.getByRole('button').click()
  await expect(heading).toHaveAttribute('aria-sort', 'ascending')
  const names = await columnText(page, 'Name')
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })))
  await heading.getByRole('button').click()
  await expect(heading).toHaveAttribute('aria-sort', 'descending')
  expect((await columnText(page, 'Name'))[0].localeCompare(names[0])).toBeGreaterThan(0)

  await page.reload()
  await search.fill(name)
  await expect(row(page, name)).toBeVisible()
  await app.restart()
  await page.reload()
  await search.fill(name)
  await page.getByRole('button', { name: `Delete ${name}` }).click()
  await expect(dialog(page).getByRole('button', { name: 'Cancel' })).toBeFocused()
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(row(page, name)).toBeVisible()
  await expect(page.getByRole('button', { name: `Delete ${name}` })).toBeFocused()
}

test('R1, R2, S4, D1: organizations', async ({ page, app }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'New organization' }).click()
  await dialog(page).getByLabel('Name').fill('Zebra Works')
  await dialog(page).getByLabel('Website').fill('zebra.example')
  await dialog(page).getByLabel('Industry').fill('Printing')
  await save(page, 'Save organization')
  await expect(page.getByText('Organization saved')).toBeVisible()
  await useTable({ page, app }, { name: 'Zebra Works', noun: 'organization' })

  await page.getByRole('button', { name: 'Edit Zebra Works' }).click()
  await expect(dialog(page).getByLabel('Website')).toHaveValue('https://zebra.example')
  await dialog(page).getByLabel('Name').fill('Zebra Print')
  await save(page, 'Save organization')
  await page.reload()
  await page.getByRole('textbox', { name: 'Search organizations' }).fill('Zebra')
  await page.getByRole('button', { name: 'Delete Zebra Print' }).click()
  await expect(dialog(page)).toContainText("It has no contacts or deals. This can't be undone.")
  await save(page, 'Delete organization')
  await expect(page.getByText("No organizations match 'Zebra'.")).toBeVisible()
  expect(await app.get('/organizations')).toHaveLength(25)
})

test('R1, R2, S4, D1: contacts', async ({ page, app }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'New contact' }).click()
  await dialog(page).getByLabel('Name').fill('Zadie Young')
  await dialog(page).getByLabel('Email').fill('zadie@tidewater.example')
  await choose(page, { Organization: 'Tidewater Logistics' })
  await save(page, 'Save contact')
  await useTable({ page, app }, { name: 'Zadie Young', noun: 'contact' })

  await page.getByRole('button', { name: 'Edit Zadie Young' }).click()
  await dialog(page).getByLabel('Status').selectOption('Qualified')
  await dialog(page).getByLabel('Job title').fill('Buyer')
  await save(page, 'Save contact')
  await expect(row(page, 'Zadie Young')).toContainText('Buyer')
  await page.reload()
  await page.getByRole('textbox', { name: 'Search contacts' }).fill('Zadie')
  await expect(row(page, 'Zadie Young')).toContainText('Qualified')
  await page.getByRole('button', { name: 'Delete Zadie Young' }).click()
  await expect(dialog(page)).toContainText('They have no activities of their own.')
  await save(page, 'Delete contact')
  expect(await app.get('/contacts')).toHaveLength(80)
})

test('R1, R2, S4, D1: deals', async ({ page, app }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'New deal', exact: true }).click()
  await dialog(page).getByLabel('Name').fill('Zinc order')
  await choose(page, { Organization: 'Copperline Tools' })
  await choose(page, { 'Main contact': 'Mei Tanaka' })
  await dialog(page).getByLabel('Value in US dollars').fill('12,500')
  await expect(dialog(page).getByLabel('Close date')).toHaveValue('2027-01-21')
  await save(page, 'Save deal')
  await useTable({ page, app }, { name: 'Zinc order', noun: 'deal' })

  await page.getByRole('button', { name: 'Edit Zinc order' }).click()
  await dialog(page).getByLabel('Stage').selectOption('Proposal')
  await expect(dialog(page).getByLabel('Probability of close')).toHaveValue('40')
  await dialog(page).getByLabel('Probability of close').fill('55')
  await save(page, 'Save deal')
  await expect(row(page, 'Zinc order')).toContainText('55%')
  await page.reload()
  await page.getByRole('textbox', { name: 'Search deals' }).fill('Zinc')
  for (const text of ['Proposal', '$12,500', '55%', '$6,875', '21 Jan 2027'])
    await expect(row(page, 'Zinc order')).toContainText(text)
  await page.getByRole('button', { name: 'Delete Zinc order' }).click()
  await expect(dialog(page)).toContainText('Its 1 stage change will be deleted too.')
  await save(page, 'Delete deal')
  expect(await app.get('/deals')).toHaveLength(60)
})

test('D2, D3, D4: confirmations count what is linked, and deleting does what they say', async ({ page, app }) => {
  const organization = await app.get<OrganizationDetail>('/organizations/3')
  await page.goto('/organizations/3')
  await page.getByRole('main').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(dialog(page)).toContainText(
    `Its ${organization.contacts.length} contacts and ${organization.deals.length} deals will be kept without an organization, and those deals will lose their main contact.`,
  )
  await save(page, 'Delete organization')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Organizations')
  const deal = await app.get<DealDetail>(`/deals/${organization.deals[0].id}`)
  expect([deal.organization_id, deal.main_contact_id]).toEqual([null, null])

  const { deals, activities } = await app.get<DeleteImpact['contacts']>('/contacts/1/delete-impact')
  await page.goto('/contacts/1')
  await page.getByRole('main').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(dialog(page)).toContainText(
    `They are the main contact on ${deals} deals, which will be kept with no main contact.`,
  )
  await expect(dialog(page)).toContainText(`Their own ${activities} activit`)
  await save(page, 'Delete contact')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contacts')

  const impact = await app.get<DeleteImpact['deals']>('/deals/29/delete-impact')
  await page.goto('/deals/29')
  await page.getByRole('main').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(dialog(page)).toContainText(`${impact.activities} activit`)
  await expect(dialog(page)).toContainText(`${impact.stage_changes} stage changes will be deleted too.`)
  await save(page, 'Delete deal')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deals')
})

test('R6: mistakes are explained beside their fields', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'New contact' }).click()
  await dialog(page).getByLabel('Email').fill('sam@')
  await dialog(page).getByLabel('Phone').click()
  await expect(dialog(page).getByLabel('Email')).toHaveAccessibleDescription(
    'Enter a valid email, like sam@example.com',
  )
  await dialog(page).getByRole('button', { name: 'Save contact' }).click()
  await expect(dialog(page).getByLabel('Name')).toHaveAccessibleDescription('Enter a name')
  await expect(dialog(page).getByLabel('Name')).toBeFocused()
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'New contact' })).toBeFocused()

  await page.goto('/deals')
  await page.getByRole('button', { name: 'New deal', exact: true }).click()
  await dialog(page).getByLabel('Value in US dollars').fill('-1')
  await dialog(page).getByLabel('Probability of close').fill('101')
  await dialog(page).getByRole('button', { name: 'Save deal' }).click()
  await expect(dialog(page).getByLabel('Value in US dollars')).toHaveAccessibleDescription('Enter a value of 0 or more')
  await expect(dialog(page).getByLabel('Probability of close')).toHaveAccessibleDescription(
    'Enter a probability from 0 to 100',
  )
  await expect(dialog(page).getByRole('combobox', { name: 'Organization' })).toHaveAccessibleDescription(
    'Choose an organization',
  )
})

test("R6: the API's own messages also appear beside the field", async ({ page, app }) => {
  app.expectError(/422 \(Unprocessable/)
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'New contact' }).click()
  await dialog(page).getByLabel('Name').fill('Late Arrival')
  await choose(page, { Organization: 'Larkspur Books' })
  // Deleted in another window while this form was open
  await app.delete('/organizations/14')
  await dialog(page).getByRole('button', { name: 'Save contact' }).click()
  await expect(dialog(page).getByRole('combobox', { name: 'Organization' })).toHaveAccessibleDescription(
    'That organization no longer exists. Choose another',
  )
})

test('R3, L2: header search finds and opens each kind, by mouse and keyboard', async ({ page }) => {
  await page.goto('/')
  await openSection(page, 'Contacts')
  const search = page.getByRole('combobox', { name: 'Search organizations, contacts and deals' })

  await page.keyboard.press('/')
  await expect(search).toBeFocused()
  await page.keyboard.type('TIDEWATER')
  const results = page.getByRole('listbox', { name: 'Search results' })
  await expect(results.getByRole('option')).toHaveText([/Tidewater Logistics\s*Logistics/])
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tidewater Logistics')

  await page.keyboard.press('Control+k')
  await page.keyboard.type('elena')
  await results.getByRole('option', { name: /Elena Marsh/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Elena Marsh')

  await search.fill('co')
  await expect(results.getByText('Organizations')).toBeVisible()
  await expect(results.getByText('Deals')).toBeVisible()
  const options = results.getByRole('option')
  await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('ArrowDown')
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Escape')
  await expect(results).toBeHidden()

  await search.fill('fleet telematics')
  await expect(results.getByRole('option', { name: /Fleet telematics phase 2.*Negotiation, \$96k/ })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fleet telematics phase 2')
  await expect(detail(page, 'Value')).toHaveText('$96,000')

  await search.fill('xyz')
  await expect(results.getByText("No matches for 'xyz'")).toBeVisible()
})

test('R1, L2: a contact can be added, edited and deleted by keyboard alone', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'New contact' }).focus()
  await page.keyboard.press('Enter')
  await expect(dialog(page).getByLabel('Name')).toBeFocused()
  await page.keyboard.type('Zelda Keys')
  for (const text of ['zelda@example.com', '555', 'Typist']) {
    await page.keyboard.press('Tab')
    await page.keyboard.type(text)
  }
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await page.keyboard.type('kestrel')
  await page.keyboard.press('Enter')
  await expect(dialog(page).getByRole('combobox', { name: 'Organization' })).toHaveText('Kestrel Finance')
  await expect(dialog(page).getByRole('combobox', { name: 'Organization' })).toBeFocused()
  await dialog(page).getByLabel('Name').press('Enter')
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'New contact' })).toBeFocused()

  await page.getByRole('textbox', { name: 'Search contacts' }).fill('Zelda')
  await expect(row(page, 'Zelda Keys')).toContainText('Kestrel Finance')
  await page.getByRole('button', { name: 'Edit Zelda Keys' }).press('Enter')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Edit Zelda Keys' })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Space')
  await expect(dialog(page).getByRole('button', { name: 'Delete contact' })).toBeEnabled()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByText("No contacts match 'Zelda'.")).toBeVisible()
})

test('R2: every column of every table fits in a 1280 pixel window, late deals included', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  for (const path of ['/organizations', '/contacts', '/deals']) {
    await page.goto(path)
    await page.getByLabel('Rows per page').selectOption('100')
    await expect(page.getByText(/^1-(\d+) of \1$/)).toBeVisible()
    const hidden = await page
      .getByRole('table')
      .evaluate((table) => table.scrollWidth - table.parentElement!.clientWidth)
    expect(hidden, path).toBeLessThanOrEqual(0)
  }
})
