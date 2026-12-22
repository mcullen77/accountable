import { expect, type Page } from '@playwright/test'

export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'

export const column = (page: Page, stage: Stage) => page.locator(`[data-column="${stage}"]`)
export const card = (page: Page, name: string) => page.getByRole('article', { name, exact: true })

export const cardsIn = (page: Page, stage: Stage) =>
  column(page, stage)
    .getByRole('article')
    .evaluateAll((cards) => cards.map((element) => element.getAttribute('aria-label')))

/** Drag a card to just above or just below the place another has, or onto a column's empty space. */
export async function drag(page: Page, name: string, to: { card: string; half: 'top' | 'bottom' } | { column: Stage }) {
  // Cards slide into place after a drop. A trial hover waits until they are still
  if ('card' in to) await card(page, to.card).hover({ trial: true })
  await card(page, name).hover({ trial: true })
  const from = (await card(page, name).boundingBox())!
  await page.mouse.move(from.x + 40, from.y + 45)
  await page.mouse.down()
  await page.mouse.move(from.x + 52, from.y + 50, { steps: 3 })
  // The card is held by the point it was picked up at, so allow for where that is on the card
  const target = (await ('card' in to ? card(page, to.card) : column(page, to.column)).boundingBox())!
  const y = 'card' in to ? target.y + 45 + (to.half === 'top' ? -12 : 20) : target.y + target.height - 20
  await page.mouse.move(target.x + 60, y, { steps: 12 })
  await page.mouse.move(target.x + 62, y + 1, { steps: 3 })
  await page.mouse.up()
}

export async function expectOrder(page: Page, stage: Stage, names: string[]) {
  await expect.poll(() => cardsIn(page, stage)).toEqual(names)
}

/** What the board tells screen readers. The drag library adds an empty region of its own. */
export const announcement = (page: Page) => page.locator('main p[role=status]')
