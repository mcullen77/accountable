const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** $48,200 */
export const money = (cents: number) => `$${whole.format(cents / 100)}`

/** $48.2k or $1.2M, for charts and summary figures */
export function shortMoney(cents: number) {
  const dollars = cents / 100
  // Each limit is where rounding to one decimal would reach the next unit
  if (dollars >= 999_950_000) return `$${oneDecimal(dollars / 1e9)}B`
  if (dollars >= 999_950) return `$${oneDecimal(dollars / 1e6)}M`
  if (dollars >= 999.5) return `$${oneDecimal(dollars / 1e3)}k`
  return money(cents)
}

const oneDecimal = (value: number) => value.toFixed(1).replace(/\.0$/, '')

export const percent = (value: number) => `${value}%`

/** 22 Dec 2026. Reads the text itself, so no time zone can shift the day. */
export function shortDate(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split('-')
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`
}

/** 22 Dec 2026, 14:05 */
export const dateTime = (iso: string) => `${shortDate(iso)}, ${iso.slice(11, 16)}`

/** "2026-12" becomes Dec, or Dec 26 with the year */
export function monthName(month: string, withYear = false) {
  const [year, number] = month.split('-')
  return MONTHS[Number(number) - 1] + (withYear ? ` ${year.slice(2)}` : '')
}

/** "2026-12" becomes Dec 2026 */
export const monthAndYear = (month: string) => `${monthName(month)} ${month.slice(0, 4)}`

const DAY = 86_400_000
const dayNumber = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY

export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from)

export const addDays = (iso: string, days: number) =>
  new Date((dayNumber(iso) + days) * DAY).toISOString().slice(0, 10)

/** "1 deal" or "4 deals" */
export const plural = (count: number, one: string, many = `${one}s`) => `${whole.format(count)} ${count === 1 ? one : many}`
