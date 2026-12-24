import { expect, type Page } from '@playwright/test'

export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'

export const column = (page: Page, stage: Stage) => page.locator(`[data-column="${stage}"]`)
export const card = (page: Page, name: string) => page.getByRole('article', { name, exact: true })

export const cardsIn = (page: Page, stage: Stage) =>
  column(page, stage)
    .getByRole('article')
    .evaluateAll((cards) => cards.map((element) => element.getAttribute('aria-label')))

interface Drag {
  card: string
  to: { card: string; half: 'top' | 'bottom' } | { column: Stage }
}

/** Where a card is picked up, from its top left corner, in pixels. Away from its links and buttons. */
const HOLD = { x: 40, y: 45 }
/** A first small movement, enough for a press to become a drag. */
const NUDGE = { x: 12, y: 5 }
/** How far past another card's place the held card goes, to land above or below it. */
const PAST = { top: -12, bottom: 20 }
const FROM_COLUMN_FOOT = 20
const INTO_TARGET = 60
const FEW_STEPS = { steps: 3 }
const MANY_STEPS = { steps: 12 }

/** Drag a card to just above or just below the place another has, or onto a column's empty space. */
export async function drag(page: Page, { card: name, to }: Drag) {
  // Cards slide into place after a drop. A trial hover waits until they are still
  if ('card' in to) await card(page, to.card).hover({ trial: true })
  await card(page, name).hover({ trial: true })
  const from = (await card(page, name).boundingBox())!
  await page.mouse.move(from.x + HOLD.x, from.y + HOLD.y)
  await page.mouse.down()
  await page.mouse.move(from.x + HOLD.x + NUDGE.x, from.y + HOLD.y + NUDGE.y, FEW_STEPS)
  // The card is held by the point it was picked up at, so allow for where that is on the card
  const target = (await ('card' in to ? card(page, to.card) : column(page, to.column)).boundingBox())!
  const y = 'card' in to ? target.y + HOLD.y + PAST[to.half] : target.y + target.height - FROM_COLUMN_FOOT
  await page.mouse.move(target.x + INTO_TARGET, y, MANY_STEPS)
  await page.mouse.move(target.x + INTO_TARGET + 2, y + 1, FEW_STEPS)
  await page.mouse.up()
}

/** Check the names of the cards in one or more columns, from the top. */
export async function expectOrder(page: Page, columns: Partial<Record<Stage, string[]>>) {
  for (const [stage, names] of Object.entries(columns)) {
    await expect.poll(() => cardsIn(page, stage as Stage)).toEqual(names)
  }
}

/** What the board tells screen readers. The drag library adds an empty region of its own. */
export const announcement = (page: Page) => page.locator('main p[role=status]')
