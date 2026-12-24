import type { Activity, Contact, Deal, Pipeline } from '../frontend/src/api/types'
import { announcement, card, cardsIn, column, drag, expectOrder } from './board'
import { choose, detail, dialog, expect, openSection, row, save, test, timeline } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.goto('/pipeline')
  await expect(column(page, 'new').getByRole('article').first()).toBeVisible()
})

test('P1, P2, P8: dragging to another column changes the stage and probability, and it stays put', async ({ page }) => {
  const [first, ...rest] = (await cardsIn(page, 'negotiation')) as string[]
  await drag(page, { card: 'Meeting room screens', to: { card: rest[0], half: 'top' } })
  const order = [first, 'Meeting room screens', ...rest]
  await expectOrder(page, { negotiation: order })
  await expect(page.getByText('Meeting room screens moved to Negotiation')).toBeVisible()
  await page.reload()
  await expectOrder(page, { negotiation: order })
  await openSection(page, 'Deals')
  await page.getByRole('textbox', { name: 'Search deals' }).fill('Meeting room')
  await expect(row(page, 'Meeting room screens')).toContainText('Negotiation')
  await expect(row(page, 'Meeting room screens')).toContainText('70%')
})

test('P8: reordering within a column survives a refresh, and adds no entry', async ({ page, app }) => {
  const [a, b, c, ...rest] = (await cardsIn(page, 'new')) as string[]
  await drag(page, { card: a, to: { card: b, half: 'bottom' } })
  await expectOrder(page, { new: [b, a, c, ...rest] })
  await drag(page, { card: c, to: { card: b, half: 'top' } })
  await expectOrder(page, { new: [c, b, a, ...rest] })
  await expect.poll(async () => (await app.get<Pipeline>('/pipeline')).columns[0].deals[0].name).toBe(c)
  await page.reload()
  await expectOrder(page, { new: [c, b, a, ...rest] })
  const { id } = (await app.get<Deal[]>('/deals')).find(({ name }) => name === a)!
  expect((await app.get<Activity[]>(`/deals/${id}/timeline`)).filter(({ kind }) => kind === 'stage_change')).toEqual([])
})

test('P9: the totals change on the drop, before the save has finished', async ({ page }) => {
  let answer = () => {}
  const held = new Promise<void>((resolve) => (answer = resolve))
  await page.route('**/move', async (route) => {
    await held
    await route.continue()
  })
  await expect(page.getByText('Expected revenue$654.9k')).toBeVisible()
  await expect(column(page, 'negotiation')).toContainText('$465.1k total')
  await drag(page, { card: 'Dispensary cabinets', to: { card: 'Hospital bed frames', half: 'top' } })
  // 19,400 at 70%, up from 20%, adds 9,700 of expected revenue
  await expect(column(page, 'negotiation')).toContainText('$484.5k total')
  await expect(column(page, 'negotiation').getByRole('heading')).toHaveText('Negotiation7')
  await expect(page.getByText('Expected revenue$664.6k')).toBeVisible()
  answer()
  await expect(page.getByText('Dispensary cabinets moved to Negotiation')).toBeVisible()
  await expect(page.getByText('Expected revenue$664.6k')).toBeVisible()
})

test('P3, P6, P14: Won sets the close date and makes the contact a customer', async ({ page, app }) => {
  const lead = (await app.get<Contact[]>('/contacts')).find(
    ({ status, organization_id }) => status === 'lead' && organization_id,
  )!
  const deal = await app.post<Deal>('/deals', {
    name: 'Soon won',
    organization_id: lead.organization_id,
    main_contact_id: lead.id,
    value_cents: 100_000,
    close_date: '2027-03-01',
  })
  await page.reload()
  await expect(card(page, 'Soon won')).toBeVisible()
  await drag(page, { card: 'Soon won', to: { card: 'Data room setup', half: 'top' } })
  await expect.poll(async () => (await cardsIn(page, 'won'))[0]).toBe('Soon won')
  await expect(card(page, 'Soon won')).toContainText('22 Dec 2026')
  await expect(page.getByText('Soon won moved to Won')).toBeVisible()
  await page.goto(`/contacts/${lead.id}`)
  await expect(detail(page, 'Status')).toHaveText('Customer')

  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('main').getByRole('button', { name: 'Edit', exact: true }).click()
  await dialog(page).getByLabel('Close date').fill('2026-12-23')
  await dialog(page).getByRole('button', { name: 'Save deal' }).click()
  await expect(dialog(page).getByText('Choose today or earlier for a deal that is won or lost')).toBeVisible()
  await dialog(page).getByLabel('Close date').fill('2026-12-15')
  await save(page, 'Save deal')
  await expect(detail(page, 'Close date')).toHaveText('15 Dec 2026')
})

test('P4, P5: Lost asks for a reason, and Cancel puts the card back', async ({ page, app }) => {
  const before = (await cardsIn(page, 'proposal')) as string[]
  await drag(page, { card: 'Freight yard lighting', to: { card: 'Loyalty scheme', half: 'top' } })
  await expect(dialog(page)).toContainText('Mark Freight yard lighting as lost?')
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expectOrder(page, { proposal: before })
  expect((await app.get<Pipeline>('/pipeline')).columns[2].deals.map(({ name }) => name)).toEqual(before)

  await drag(page, { card: 'Freight yard lighting', to: { card: 'Loyalty scheme', half: 'top' } })
  await dialog(page).getByLabel('Reason').fill('Budget was cut')
  await save(page, 'Mark as lost')
  await expect.poll(async () => (await cardsIn(page, 'lost'))[0]).toBe('Freight yard lighting')
  await expect(page.getByText('Freight yard lighting moved to Lost')).toBeVisible()
  await card(page, 'Freight yard lighting').getByRole('link').click()
  await expect(detail(page, 'Reason it was lost')).toHaveText('Budget was cut')
  await expect(timeline(page).first()).toContainText('Moved from Proposal to Lost')
  await expect(timeline(page).first()).toContainText('Reason: Budget was cut')

  // Shown on the deal only while it is lost, but kept in its timeline
  await page.getByRole('button', { name: 'Move to' }).click()
  await page.getByRole('menuitem', { name: 'Proposal' }).click()
  await expect(detail(page, 'Stage')).toHaveText('Proposal')
  await expect(detail(page, 'Reason it was lost')).toHaveCount(0)
  await expect(timeline(page).nth(1)).toContainText('Reason: Budget was cut')
})

test('P4: the reason can be left blank, from the deal page too', async ({ page }) => {
  await card(page, 'Document storage').getByRole('link').click()
  await page.getByRole('button', { name: 'Move to' }).click()
  await page.getByRole('menuitem', { name: 'Lost' }).click()
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(detail(page, 'Stage')).toHaveText('New')
  await page.getByRole('button', { name: 'Move to' }).click()
  await page.getByRole('menuitem', { name: 'Lost' }).click()
  await save(page, 'Mark as lost')
  await expect(detail(page, 'Stage')).toHaveText('Lost')
  await expect(detail(page, 'Reason it was lost')).toHaveText('No reason given')
})

test('P10: a deal added in a column starts at that stage, at the top', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal to Proposal' }).click()
  await expect(dialog(page).getByLabel('Stage')).toHaveValue('proposal')
  await expect(dialog(page).getByLabel('Probability of close')).toHaveValue('40')
  await dialog(page).getByLabel('Name').fill('Straight in')
  await choose(page, { Organization: 'Larkspur Books' })
  await dialog(page).getByLabel('Value in US dollars').fill('5000')
  await save(page, 'Save deal')
  await expect.poll(async () => (await cardsIn(page, 'proposal'))[0]).toBe('Straight in')
})

test('P11, L4: late deals are marked, on the board and in the table', async ({ page }) => {
  await expect(page.getByRole('article').filter({ hasText: 'Late' })).toHaveCount(5)
  await expect(card(page, 'Hospital bed frames')).toContainText('Late')
  await openSection(page, 'Deals')
  await page.getByRole('textbox', { name: 'Search deals' }).fill('late')
  await expect(row(page, 'Hospital bed frames').getByText('Late')).toBeVisible()
  await page.getByRole('textbox', { name: 'Search deals' }).fill('Fleet')
  await expect(row(page, 'Fleet telematics phase 2').getByText('Late')).toHaveCount(0)
})

test('P12: deals closed more than 90 days ago are only in the table', async ({ page, app }) => {
  const deals = await app.get<Deal[]>('/deals')
  for (const stage of ['won', 'lost'] as const) {
    const recent = deals
      .filter((deal) => deal.stage === stage && deal.close_date >= '2026-09-23')
      .map(({ name }) => name)
    expect((await cardsIn(page, stage)).sort()).toEqual(recent.sort())
    expect(recent.length).toBeLessThan(deals.filter((deal) => deal.stage === stage).length)
  }
})

test('P13: the Move to menu, by mouse and by keyboard', async ({ page }) => {
  await card(page, 'Tool vending trial').getByRole('button', { name: /^Move/ }).click()
  await page.getByRole('menuitem', { name: 'Qualified' }).click()
  await expect.poll(async () => (await cardsIn(page, 'qualified'))[0]).toBe('Tool vending trial')

  const button = card(page, 'Tool vending trial').getByRole('button', { name: /^Move/ })
  await expect(button).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem')).toHaveText(['New', 'Proposal', 'Negotiation', 'Won', 'Lost'])
  await page.keyboard.press('End')
  // The menu moves its focus just after the key, so Enter straight away could choose the item before
  await expect(page.getByRole('menuitem', { name: 'Lost' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog(page)).toContainText('Mark Tool vending trial as lost?')
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Home')
  await expect(page.getByRole('menuitem', { name: 'New' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await cardsIn(page, 'new'))[0]).toBe('Tool vending trial')
  await expect(button).toBeFocused()
})

test('P13: pressing an item in the Move to menu never drags the card', async ({ page }) => {
  const before = await cardsIn(page, 'qualified')
  const button = card(page, 'Warehouse racking').getByRole('button', { name: /^Move/ })
  const item = page.getByRole('menuitem', { name: 'Negotiation' })
  const press = async () => {
    await button.click()
    const box = (await item.boundingBox())!
    const [x, y] = [box.x + 15, box.y + box.height / 2]
    await page.mouse.move(x, y)
    await page.mouse.down()
    return { x, y }
  }
  // Sliding off the menu before letting go chooses nothing
  const { x, y } = await press()
  await page.mouse.move(x + 260, y, { steps: 12 })
  await expect(announcement(page)).toHaveText('')
  await page.mouse.up()
  await page.keyboard.press('Escape')
  await expect(item).toHaveCount(0)
  await expectOrder(page, { qualified: before as string[] })

  // A slightly shaky click still chooses the item
  const start = await press()
  await page.mouse.move(start.x + 14, start.y, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await cardsIn(page, 'negotiation'))[0]).toBe('Warehouse racking')
})

test('P13: picking up a card with the keyboard', async ({ page }) => {
  const start = (await cardsIn(page, 'new')) as string[]
  const [a, b, c, ...rest] = start
  const grip = page.getByRole('button', { name: `Pick up ${a}` })
  const status = announcement(page)
  await grip.focus()
  await page.keyboard.press('Space')
  await expect(status).toHaveText(`Picked up ${a}. It is in New, place 1 of ${start.length}.`)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(status).toHaveText(`${a} is in New, place 3 of ${start.length}.`)
  await page.keyboard.press('Space')
  await expectOrder(page, { new: [b, c, a, ...rest] })
  await expect(grip).toBeFocused()

  // Escape puts it back
  await page.keyboard.press('Space')
  await expect(status).toContainText('Picked up')
  await page.keyboard.press('ArrowRight')
  await expect(status).toContainText('Qualified')
  await page.keyboard.press('Escape')
  await expectOrder(page, { new: [b, c, a, ...rest] })
  await expect(grip).toBeFocused()

  // Across two columns, then saved
  await page.keyboard.press('Space')
  await expect(status).toContainText('Picked up')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(status).toContainText('Proposal, place 3')
  await page.keyboard.press('Space')
  await expect(page.getByText(`${a} moved to Proposal`)).toBeVisible()
  await expect(grip).toBeFocused()
  await page.reload()
  await expect.poll(async () => (await cardsIn(page, 'proposal'))[2]).toBe(a)
})

test('P13: the keyboard can move a card into an empty column, and to Lost', async ({ page, app }) => {
  for (const deal of (await app.get<Pipeline>('/pipeline')).columns[4].deals) await app.delete(`/deals/${deal.id}`)
  await page.reload()
  await expectOrder(page, { won: [] })
  // Won is also empty before the board loads, so wait for the cards themselves
  await expect(column(page, 'negotiation').getByRole('article')).not.toHaveCount(0)
  const [first] = (await cardsIn(page, 'negotiation')) as string[]
  const grip = page.getByRole('button', { name: `Pick up ${first}` })
  const status = announcement(page)
  await grip.focus()
  await page.keyboard.press('Space')
  await expect(status).toContainText('Picked up')
  await page.keyboard.press('ArrowRight')
  await expect(status).toContainText('Won, place 1 of 1')
  await page.keyboard.press('Space')
  await expectOrder(page, { won: [first] })
  await expect(page.getByText(`${first} moved to Won`)).toBeVisible()

  await expect(grip).toBeFocused()
  await page.keyboard.press('Space')
  await expect(status).toContainText('Picked up')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  await expect(dialog(page).getByLabel('Reason')).toBeFocused()
  await page.keyboard.press('Escape')
  await expectOrder(page, { won: [first] })
  await expect(grip).toBeFocused()
})

test('P8: dragging by mouse into an empty column', async ({ page, app }) => {
  for (const deal of (await app.get<Pipeline>('/pipeline')).columns[4].deals) await app.delete(`/deals/${deal.id}`)
  await page.reload()
  await expectOrder(page, { won: [] })
  await drag(page, { card: 'Hospital bed frames', to: { column: 'won' } })
  await expectOrder(page, { won: ['Hospital bed frames'] })
})

test('P1: a failed save puts the card back and says so', async ({ page, app }) => {
  app.expectError(/500 \(Internal Server Error\)/)
  await page.route('**/move', (route) => route.fulfill({ status: 500, json: { detail: 'The disk is full.' } }))
  const before = { new: await cardsIn(page, 'new'), proposal: await cardsIn(page, 'proposal') }
  await drag(page, { card: 'Meeting room screens', to: { card: 'Freight yard lighting', half: 'top' } })
  await expect(page.getByText('Meeting room screens was not moved. The disk is full.')).toBeVisible()
  await expectOrder(page, { new: before.new as string[] })
  await expectOrder(page, { proposal: before.proposal as string[] })
})

test('P8: quick moves one after another all land', async ({ page, app }) => {
  for (const name of ['Holiday display units', 'Document storage', 'Kitchen equipment lease']) {
    await card(page, name).getByRole('button', { name: /^Move/ }).click()
    await page.getByRole('menuitem', { name: 'Proposal' }).click()
  }
  const top = ['Kitchen equipment lease', 'Document storage', 'Holiday display units']
  await expect.poll(async () => (await cardsIn(page, 'proposal')).slice(0, 3)).toEqual(top)
  await expect
    .poll(async () => (await app.get<Pipeline>('/pipeline')).columns[2].deals.slice(0, 3).map(({ name }) => name))
    .toEqual(top)
})
