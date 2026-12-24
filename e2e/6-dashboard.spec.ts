import type { Page } from '@playwright/test'

import { cardsIn, column } from './board'
import { type App, dialog, expect, openSection, save, test } from './fixtures'

interface Deal {
  id: number
  stage: string
  value_cents: number
  probability: number
  close_date: string
}

const STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won']
const MONTHS = Array.from({ length: 12 }, (_, index) => `2026-${String(index + 1).padStart(2, '0')}`)

const sum = (deals: Deal[], of: (deal: Deal) => number) => deals.reduce((total, deal) => total + of(deal), 0)
const value = (deals: Deal[]) => sum(deals, (deal) => deal.value_cents) / 100
const expected = (deals: Deal[]) => sum(deals, (deal) => (deal.value_cents * deal.probability) / 100) / 100
const full = (dollars: number) => `$${Math.round(dollars).toLocaleString('en-US')}`
const trim = (number: number) => number.toFixed(1).replace(/\.0$/, '')
const short = (dollars: number) =>
  dollars >= 999_950 ? `$${trim(dollars / 1e6)}M` : dollars >= 1000 ? `$${trim(dollars / 1000)}k` : full(dollars)

const dealsAndLate = (deals: Deal[]) => {
  const late = deals.filter(({ close_date }) => close_date < '2026-12-22').length
  return `${deals.length} ${deals.length === 1 ? 'deal' : 'deals'}${late ? `, ${late} late` : ''}`
}

/** The furthest a deal got, worked out from its history alone. */
async function reached(app: App, deal: Deal) {
  const history: { from_stage: string | null; to_stage: string | null }[] = await app.get(`/deals/${deal.id}/timeline`)
  const visited = [deal.stage, ...history.flatMap(({ from_stage, to_stage }) => [from_stage, to_stage])]
  return Math.max(0, ...visited.map((stage) => STAGES.indexOf(stage ?? '')))
}

/** Check every figure on the dashboard against one worked out here from the records. */
async function checkFigures(page: Page, app: App) {
  const deals: Deal[] = await app.get('/deals')
  const open = deals.filter(({ stage }) => !['won', 'lost'].includes(stage))
  const won = deals.filter(({ stage, close_date }) => stage === 'won' && MONTHS.includes(close_date.slice(0, 7)))
  const tile = (name: string) => page.locator(`[data-tile="${name}"]`)
  await expect(tile('Revenue won').locator('b')).toHaveText(short(value(won)))
  await expect(tile('Deals won').locator('b')).toHaveText(String(won.length))
  await expect(tile('Open pipeline').locator('b')).toHaveText(short(value(open)))
  const late = open.filter(({ close_date }) => close_date < '2026-12-22').length
  await expect(tile('Open pipeline')).toContainText(`${open.length} deals, ${late} late`)
  await expect(tile('Expected revenue').locator('b')).toHaveText(short(expected(open)))

  const byMonth = MONTHS.map((month) => won.filter(({ close_date }) => close_date.startsWith(month)))
  await expect(page.locator('[data-chart=revenue] td')).toHaveText(byMonth.map((found) => full(value(found))))
  await expect(page.locator('[data-chart=count] td')).toHaveText(byMonth.map((found) => new RegExp(`^${found.length} deals?$`)))

  const furthest = await Promise.all(deals.map((deal) => reached(app, deal)))
  const steps = STAGES.map((_, index) => deals.filter((_deal, place) => furthest[place] >= index))
  const rows = page.locator('[data-chart=funnel]').getByRole('row')
  for (const [index, step] of steps.entries()) {
    const cells = rows.nth(index + 1).getByRole('cell')
    await expect(cells.nth(0)).toContainText(short(value(step)))
    await expect(cells.nth(1)).toHaveText(String(step.length))
    await expect(cells.nth(2)).toHaveText(`${Math.round((100 * value(step)) / value(steps[0]))}%`)
  }

  const legend = page.locator('[data-chart=stages] tbody tr')
  for (const [index, stage] of STAGES.slice(0, 4).entries()) {
    const found = open.filter((deal) => deal.stage === stage)
    await expect(legend.nth(index).getByRole('cell')).toHaveText([dealsAndLate(found), short(value(found)), short(expected(found))])
  }
  await expect(page.locator('[data-chart=stages] tfoot').getByRole('cell')).toHaveText([
    dealsAndLate(open),
    short(value(open)),
    short(expected(open)),
  ])
}

test('B1, B2, B3: every figure matches the records', async ({ page, app }) => {
  await page.goto('/')
  await checkFigures(page, app)
})

test('B2: a stage on the dashboard opens its deals, and Back returns', async ({ page, app }) => {
  const deals: Deal[] = await app.get('/deals')
  const count = deals.filter(({ stage }) => stage === 'proposal').length
  await page.goto('/')
  await page.getByRole('link', { name: `${count} deals in Proposal` }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deals')
  await expect(page.getByRole('button', { name: `Proposal ${count}`, exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText(`1-${count} of ${count}`)).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dashboard')
})

test('B5: winning a deal and adding a follow-up change the figures', async ({ page, app }) => {
  await page.goto('/')
  await expect(page.locator('[data-tile="Deals won"] b')).toHaveText('18')
  await openSection(page, 'Pipeline')
  const [name] = await cardsIn(page, 'proposal')
  await page.getByRole('button', { name: `Move to another stage: ${name}` }).click()
  await page.getByRole('menuitem', { name: 'Won' }).click()
  await expect(page.getByText(`${name} moved to Won`)).toBeVisible()
  await openSection(page, 'Dashboard')
  await expect(page.locator('[data-tile="Deals won"] b')).toHaveText('19')
  await expect(page.locator('[data-tile="Deals won"]')).toContainText('3 this month')
  await checkFigures(page, app)

  await page.goto('/contacts/1')
  await page.getByRole('button', { name: 'Log activity' }).click()
  await dialog(page).getByLabel('Description').fill('Send the brochure')
  await dialog(page).getByLabel('Follow-up date').fill('2027-01-04')
  await save(page, 'Save activity')
  await openSection(page, 'Dashboard')
  await expect(page.getByRole('checkbox', { name: 'Mark done: Send the brochure' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem').first()).toContainText('Send the brochure')
})

test('B2, P9: the board and the dashboard agree after a move', async ({ page, app }) => {
  await page.goto('/pipeline')
  await page.getByRole('button', { name: 'Move to another stage: Solar yard sensors' }).click()
  await page.getByRole('menuitem', { name: 'Negotiation' }).click()
  await expect(page.getByText('Solar yard sensors moved to Negotiation')).toBeVisible()
  const { totals, columns } = await app.get('/pipeline')
  const [total, revenue] = [short(totals.value_cents / 100), short(totals.expected_cents / 100)]
  await expect(page.getByText(`Open value${total}`)).toBeVisible()
  await expect(page.getByText(`Expected revenue${revenue}`)).toBeVisible()
  const negotiation = short(columns[3].value_cents / 100)
  await expect(column(page, 'negotiation')).toContainText(`${negotiation} total`)
  await openSection(page, 'Dashboard')
  await expect(page.locator('[data-tile="Open pipeline"] b')).toHaveText(total)
  await expect(page.locator('[data-tile="Expected revenue"] b')).toHaveText(revenue)
  await expect(page.locator('[data-chart=stages] tbody tr').nth(3)).toContainText(negotiation)
})
