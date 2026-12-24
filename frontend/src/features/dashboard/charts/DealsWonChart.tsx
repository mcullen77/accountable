import { Bar, BarChart, LabelList, Tooltip, XAxis, YAxis } from 'recharts'

import type { Month } from '@/api/types'
import { monthAndYear, monthName, plural } from '@/lib/format'
import { COLORS, MONTH_AXIS, MonthTable, MonthTooltip, NUMBERS, summarize } from './chartParts'
import styles from './Charts.module.css'

const MARGIN = { top: 20, right: 6, bottom: 0, left: 6 }
const WIDEST_BAR = 18
const ROUNDED_TOP: [number, number, number, number] = [4, 4, 0, 0]
const CURSOR = { fill: COLORS.hover, stroke: COLORS.hoverEdge }

export function DealsWonChart({ months }: { months: Month[] }) {
  const { top, total } = summarize(months, 'count')
  return (
    <figure style={{ margin: 0 }} data-chart="count">
      <figcaption className="hidden-text">
        Deals won by month: {plural(total, 'deal')} in the last 12 months.
        {total > 0 && ` The most in a month was ${top.count}, in ${monthAndYear(top.month)}.`}
      </figcaption>
      <div aria-hidden>
        <BarChart responsive className={styles.chart} data={months} accessibilityLayer={false} margin={MARGIN}>
          <XAxis {...MONTH_AXIS} tickFormatter={(month: string) => monthName(month)[0]} />
          <YAxis hide domain={[0, 'dataMax']} />
          <Tooltip content={<MonthTooltip />} cursor={CURSOR} />
          <Bar dataKey="count" fill={COLORS.deals} radius={ROUNDED_TOP} maxBarSize={WIDEST_BAR}>
            <LabelList dataKey="count" position="top" style={NUMBERS} />
          </Bar>
        </BarChart>
      </div>
      <MonthTable name="Deals won by month" months={months} value={(month) => plural(month.count, 'deal')} />
    </figure>
  )
}
