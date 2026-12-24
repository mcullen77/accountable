/** The controls on a card that can take the focus. */
export const GRIP = '[data-grip]'
export const MOVE_BUTTON = '[data-move]'

const REDRAW_MS = 60

/** A moved card is drawn again in its new column, so give the focus back to it once it is there. */
export function focusCard(id: number, control: string) {
  setTimeout(() => document.querySelector<HTMLElement>(`[data-card="${id}"] ${control}`)?.focus(), REDRAW_MS)
}
