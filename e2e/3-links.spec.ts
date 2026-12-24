import type { Activity, Contact, Deal, DealDetail, DeleteImpact, OrganizationDetail } from '../frontend/src/api/types'
import { choose, columnText, detail, dialog, expect, row, save, test, timeline } from './fixtures'

test('R4: contacts can be filtered by status', async ({ page, app }) => {
  const contacts = await app.get<Contact[]>('/contacts')
  await page.goto('/contacts')
  for (const [name, status, label] of [
    ['Leads', 'lead', 'Lead'],
    ['Qualified', 'qualified', 'Qualified'],
    ['Customers', 'customer', 'Customer'],
  ]) {
    const count = contacts.filter((contact) => contact.status === status).length
    const filter = page.getByRole('button', { name: `${name} ${count}`, exact: true })
    await filter.click()
    await expect(filter).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText(new RegExp(`^1-\\d+ of ${count}$`))).toBeVisible()
    const shown = await columnText(page, 'Status')
    expect(new Set(shown)).toEqual(new Set([label]))
  }
  await page.getByRole('button', { name: 'All 80' }).click()
  await expect(page.getByText('1-25 of 80')).toBeVisible()
})

test('R4: deals can be filtered by stage, and a refresh keeps it', async ({ page, app }) => {
  const deals = await app.get<Deal[]>('/deals')
  await page.goto('/deals')
  for (const [name, stage] of [
    ['New', 'new'],
    ['Negotiation', 'negotiation'],
    ['Lost', 'lost'],
  ]) {
    const count = deals.filter((deal) => deal.stage === stage).length
    await page.getByRole('button', { name: `${name} ${count}`, exact: true }).click()
    await expect(page.getByText(`1-${count} of ${count}`)).toBeVisible()
    expect(new Set(await columnText(page, 'Stage'))).toEqual(new Set([name]))
  }
  await page.reload()
  await expect(page.getByRole('group', { name: 'Stage' }).locator('[aria-pressed=true]')).toContainText('Lost')
  await page.getByRole('button', { name: 'New deal in the table' }).click()
  await expect(dialog(page).getByLabel('Stage')).toHaveValue('lost')
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: `All ${deals.length}` }).click()
  await expect(page.getByText(`1-25 of ${deals.length}`)).toBeVisible()
})

test('R5: each record shows and opens what it is linked to', async ({ page }) => {
  await page.goto('/organizations/3')
  const deals = page.getByRole('region', { name: 'Deals' })
  await expect(deals.getByRole('listitem')).toHaveCount(4)
  await deals.getByRole('link', { name: 'Fleet telematics phase 2' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fleet telematics phase 2')
  await expect(detail(page, 'Organization')).toHaveText('Tidewater Logistics')
  await detail(page, 'Main contact').getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Elena Marsh')
  await expect(
    page.getByRole('region', { name: 'Deals as main contact' }).getByRole('link', { name: 'Trailer tracking' }),
  ).toBeVisible()
  await detail(page, 'Organization').getByRole('link').click()
  await expect(page.getByRole('region', { name: 'Contacts' }).getByRole('link', { name: 'Elena Marsh' })).toBeVisible()
})

test("A6: an organization's timeline shows each activity once, labelled", async ({ page, app }) => {
  const organization = await app.get<OrganizationDetail>('/organizations/3')
  const own = await Promise.all([
    ...organization.contacts.map(async ({ id }: { id: number }) =>
      (await app.get<Activity[]>(`/contacts/${id}/timeline`)).filter((item) => item.contact_id === id),
    ),
    ...organization.deals.map(({ id }) => app.get<Activity[]>(`/deals/${id}/timeline`)),
  ])
  await page.goto('/organizations/3')
  await expect(timeline(page)).toHaveCount(own.flat().length)
  const labels = await timeline(page).locator('a').allInnerTexts()
  const names = [...organization.contacts, ...organization.deals].map(({ name }: { name: string }) => name)
  expect(labels).toHaveLength(own.flat().length)
  expect(labels.every((label) => names.includes(label))).toBe(true)
})

test('R10: moving a contact warns, then clears them from their deals', async ({ page, app }) => {
  await page.goto('/contacts/3')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Elena Marsh')
  await page.getByRole('main').getByRole('button', { name: 'Edit', exact: true }).click()
  await choose(page, { Organization: 'Redfern Freight' })
  const { deals } = await app.get<DeleteImpact['contacts']>('/contacts/3/delete-impact')
  await expect(dialog(page)).toContainText(
    `Elena Marsh is the main contact on ${deals} deals with Tidewater Logistics. Changing the organization will remove them from those deals.`,
  )
  await save(page, 'Save contact')
  await expect(detail(page, 'Organization')).toHaveText('Redfern Freight')
  await expect(page.getByRole('region', { name: 'Deals as main contact' })).toContainText('No deals.')
  expect((await app.get<DealDetail>('/deals/29')).main_contact_id).toBeNull()
})

test('R8: a deal whose organization was deleted says so, and needs one before it saves', async ({ page, app }) => {
  await app.delete('/organizations/3')
  await page.goto('/deals')
  await page.getByRole('textbox', { name: 'Search deals' }).fill('Fleet telematics')
  await expect(row(page, 'Fleet telematics phase 2')).toContainText('No organization')
  await page.getByRole('button', { name: 'Edit Fleet telematics phase 2' }).click()
  await dialog(page).getByRole('button', { name: 'Save deal' }).click()
  await expect(dialog(page).getByRole('combobox', { name: 'Organization' })).toHaveAccessibleDescription(
    'Choose an organization',
  )
  await choose(page, { Organization: 'Redfern Freight' })
  await save(page, 'Save deal')
  await expect(row(page, 'Fleet telematics phase 2')).toContainText('Redfern Freight')
})

test("R5: New on an organization's page fills in the organization", async ({ page }) => {
  await page.goto('/organizations/3')
  await page.getByRole('button', { name: 'New contact' }).click()
  await expect(dialog(page).getByRole('combobox', { name: 'Organization' })).toHaveText('Tidewater Logistics')
  await dialog(page).getByLabel('Name').fill('Nell Fresh')
  await save(page, 'Save contact')
  await expect(page.getByRole('region', { name: 'Contacts' })).toContainText('Nell Fresh')

  await page.getByRole('button', { name: 'New deal with Tidewater Logistics' }).click()
  await expect(dialog(page).getByRole('combobox', { name: 'Organization' })).toHaveText('Tidewater Logistics')
  await dialog(page).getByLabel('Name').fill('Spare tyres')
  await dialog(page).getByLabel('Value in US dollars').fill('900')
  await save(page, 'Save deal')
  await expect(page.getByRole('region', { name: 'Deals' })).toContainText('Spare tyres')
})
