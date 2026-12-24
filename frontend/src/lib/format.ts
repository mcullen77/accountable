const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const YEAR_LENGTH = 'YYYY'.length
const DATE_LENGTH = 'YYYY-MM-DD'.length
const MINUTE_LENGTH = 'YYYY-MM-DDTHH:MM'.length
const MS_PER_DAY = 86_400_000

export const CENTS_PER_DOLLAR = 100

/** The last date with a four-digit year, so a date box doesn't take a longer one. */
export const LAST_DATE = '9999-12-31'

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const oneDecimal = (value: number) => value.toFixed(1).replace(/\.0$/, '')

/** $48,200 */
export const money = (cents: number) => `$${whole.format(cents / CENTS_PER_DOLLAR)}`

// Each limit is where rounding to one decimal would reach the next unit
const UNITS = [
  { from: 999_950_000, size: 1e9, suffix: 'B' },
  { from: 999_950, size: 1e6, suffix: 'M' },
  { from: 999.5, size: 1e3, suffix: 'k' },
]

/** $48.2k or $1.2M, for charts and summary figures */
export function shortMoney(cents: number) {
  const dollars = cents / CENTS_PER_DOLLAR
  const unit = UNITS.find(({ from }) => dollars >= from)
  return unit ? `$${oneDecimal(dollars / unit.size)}${unit.suffix}` : money(cents)
}

export const percent = (value: number) => `${value}%`

export const dateOf = (iso: string) => iso.slice(0, DATE_LENGTH)

/** "2026-12-22T14:05", the form a date and time box uses */
export const minuteOf = (iso: string) => iso.slice(0, MINUTE_LENGTH)

/** 22 Dec 2026. Reads the text itself, so no time zone can shift the day. */
export function shortDate(iso: string) {
  const [year, month, day] = dateOf(iso).split('-')
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`
}

/** 22 Dec 2026, 14:05 */
export const dateTime = (iso: string) => `${shortDate(iso)}, ${iso.slice(DATE_LENGTH + 1, MINUTE_LENGTH)}`

/** "2026-12" becomes Dec, or Dec 26 with the year */
export function monthName(month: string, withYear = false) {
  const [year, number] = month.split('-')
  return MONTHS[Number(number) - 1] + (withYear ? ` ${year.slice(2)}` : '')
}

/** "2026-12" becomes Dec 2026 */
export const monthAndYear = (month: string) => `${monthName(month)} ${month.slice(0, YEAR_LENGTH)}`

const dayNumber = (iso: string) => Date.parse(`${dateOf(iso)}T00:00:00Z`) / MS_PER_DAY

export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from)

export const addDays = (iso: string, days: number) =>
  dateOf(new Date((dayNumber(iso) + days) * MS_PER_DAY).toISOString())

/** A word for one thing, with its plural if that isn't just an added "s" */
export type Noun = string | [one: string, many: string]

/** "1 deal" or "4 deals" */
export function plural(count: number, noun: Noun) {
  const [one, many] = typeof noun === 'string' ? [noun, `${noun}s`] : noun
  return `${whole.format(count)} ${count === 1 ? one : many}`
}
