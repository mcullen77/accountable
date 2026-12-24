import type { Month } from '@/api/types'
import { money, monthAndYear, plural } from '@/lib/format'
import styles from './Charts.module.css'

export const COLORS = {
  text: 'var(--ink)',
  softText: 'var(--soft)',
  grid: 'var(--chart-grid)',
  cursor: 'var(--chart-cursor)',
  hover: 'var(--chart-hover)',
  hoverEdge: 'var(--chart-hover-edge)',
  revenue: 'var(--green)',
  deals: 'var(--cerulean)',
  outline: 'var(--panel)',
}
export const FONT_SIZE = 12
export const LABELS = { fontSize: FONT_SIZE, fill: COLORS.softText }
export const NUMBERS = { ...LABELS, fontFamily: 'var(--mono)' }

/** The months along the foot of both charts. */
export const MONTH_AXIS = {
  dataKey: 'month',
  tickLine: false,
  axisLine: false,
  tick: LABELS,
  interval: 0,
  height: 26,
  tickMargin: 5,
} as const

export function MonthTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: Month }[] }) {
  const month = payload?.[0]?.payload
  if (!active || !month) return null
  return (
    <div className={styles.tooltip}>
      <b>{monthAndYear(month.month)}</b>
      {money(month.revenue_cents)} from {plural(month.count, 'deal')}
    </div>
  )
}

/** The figures behind a chart, for screen readers. */
export const MonthTable = ({
  name,
  months,
  value,
}: {
  name: string
  months: Month[]
  value: (month: Month) => string
}) => (
  <table className="hidden-text">
    <caption>{name}</caption>
    <tbody>
      {months.map((month) => (
        <tr key={month.month}>
          <th scope="row">{monthAndYear(month.month)}</th>
          <td>{value(month)}</td>
        </tr>
      ))}
    </tbody>
  </table>
)

/** The best month and the total, for one of the figures. */
export const summarize = (months: Month[], figure: 'revenue_cents' | 'count') => ({
  top: months.reduce((best, month) => (month[figure] > best[figure] ? month : best)),
  total: months.reduce((sum, month) => sum + month[figure], 0),
})
