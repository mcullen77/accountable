import { Area, AreaChart, CartesianGrid, ReferenceDot, Tooltip, XAxis, YAxis } from 'recharts'

import type { Month } from '@/api/types'
import { money, monthAndYear, monthName, shortMoney } from '@/lib/format'
import { COLORS, FONT_SIZE, MONTH_AXIS, MonthTable, MonthTooltip, NUMBERS, summarize } from './chartParts'
import styles from './Charts.module.css'

const MARGIN = { top: 22, right: 16, bottom: 0, left: 0 }
const MONEY_WIDTH = 48
const MONEY_TICKS = 4
const LINE_WIDTH = 2.5
const FILL_OPACITY = 0.28
const DOT = { fill: COLORS.revenue, stroke: COLORS.outline, strokeWidth: 2 }
const RADIUS = { usual: 3.5, marked: 5, pointedAt: 6 }
const BEST_LABEL = {
  position: 'top',
  fill: COLORS.text,
  fontSize: FONT_SIZE,
  fontWeight: 600,
  fontFamily: 'var(--mono)',
} as const

/** The year is shown on the first month and on each January. */
const monthTick = (month: string, index: number) => monthName(month, index === 0 || month.endsWith('-01'))

export function RevenueChart({ months }: { months: Month[] }) {
  const { top, total } = summarize(months, 'revenue_cents')
  const thisMonth = months.length - 1
  return (
    <figure style={{ margin: 0 }} data-chart="revenue">
      <figcaption className="hidden-text">
        Revenue won by month: {money(total)} in the last 12 months.
        {total > 0 && ` The best month was ${monthAndYear(top.month)}, with ${money(top.revenue_cents)}.`}
      </figcaption>
      <div aria-hidden>
        <AreaChart responsive className={styles.chart} data={months} accessibilityLayer={false} margin={MARGIN}>
          <defs>
            <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor={COLORS.revenue} stopOpacity={FILL_OPACITY} />
              <stop offset="1" stopColor={COLORS.revenue} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={COLORS.grid} />
          <XAxis {...MONTH_AXIS} tickFormatter={monthTick} scale="band" />
          <YAxis
            tickFormatter={shortMoney}
            tickLine={false}
            axisLine={false}
            tick={NUMBERS}
            width={MONEY_WIDTH}
            tickCount={MONEY_TICKS}
          />
          <Tooltip content={<MonthTooltip />} cursor={{ stroke: COLORS.cursor }} />
          <Area
            dataKey="revenue_cents"
            type="linear"
            stroke={COLORS.revenue}
            strokeWidth={LINE_WIDTH}
            fill="url(#revenue-fill)"
            fillOpacity={1}
            dot={({ key, cx, cy, index }) => (
              <circle
                key={key}
                cx={cx}
                cy={cy}
                r={index === thisMonth ? RADIUS.marked : RADIUS.usual}
                data-month
                {...DOT}
              />
            )}
            activeDot={{ r: RADIUS.pointedAt, ...DOT }}
          />
          {total > 0 && (
            <ReferenceDot
              x={top.month}
              y={top.revenue_cents}
              r={RADIUS.marked}
              {...DOT}
              label={{ ...BEST_LABEL, value: shortMoney(top.revenue_cents) }}
            />
          )}
        </AreaChart>
      </div>
      <MonthTable name="Revenue won by month" months={months} value={(month) => money(month.revenue_cents)} />
    </figure>
  )
}
