import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, ReferenceDot, Tooltip, XAxis, YAxis } from 'recharts'
import type { Month } from '../../api/types'
import { money, monthAndYear, monthName, plural, shortMoney } from '../../lib/format'
import styles from './Dashboard.module.css'

const SMALL = { fontSize: 12, fill: '#48707a' }
const NUMBERS = { ...SMALL, fontFamily: 'var(--mono)' }

function MonthTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: Month }[] }) {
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
const MonthTable = ({ name, months, value }: { name: string; months: Month[]; value: (month: Month) => string }) => (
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

const best = (months: Month[], value: (month: Month) => number) =>
  months.reduce((top, month) => (value(month) > value(top) ? month : top))

export function RevenueChart({ months }: { months: Month[] }) {
  const top = best(months, (month) => month.revenue_cents)
  const total = months.reduce((sum, month) => sum + month.revenue_cents, 0)
  return (
    <figure style={{ margin: 0 }} data-chart="revenue">
      <figcaption className="hidden-text">
        Revenue won by month: {money(total)} in the last 12 months.
        {total > 0 && ` The best month was ${monthAndYear(top.month)}, with ${money(top.revenue_cents)}.`}
      </figcaption>
      <div aria-hidden>
        <AreaChart responsive className={styles.chart} data={months} accessibilityLayer={false} margin={{ top: 22, right: 16, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#06d6a0" stopOpacity={0.28} />
              <stop offset="1" stopColor="#06d6a0" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#e9eff1" />
          <XAxis
            dataKey="month"
            tickFormatter={(month: string, index: number) => monthName(month, index === 0 || month.endsWith('-01'))}
            tickLine={false}
            axisLine={false}
            tick={SMALL}
            interval={0}
            height={26}
            tickMargin={5}
            scale="band"
          />
          <YAxis tickFormatter={shortMoney} tickLine={false} axisLine={false} tick={NUMBERS} width={48} tickCount={4} />
          <Tooltip content={<MonthTooltip />} cursor={{ stroke: '#9db1b7' }} />
          <Area
            dataKey="revenue_cents"
            type="linear"
            stroke="#06d6a0"
            strokeWidth={2.5}
            fill="url(#revenue-fill)"
            fillOpacity={1}
            dot={({ key, cx, cy, index }) => (
              <circle key={key} cx={cx} cy={cy} r={index === months.length - 1 ? 5 : 3.5} fill="#06d6a0" stroke="#fff" strokeWidth={2} />
            )}
            activeDot={{ r: 6, fill: '#06d6a0', stroke: '#fff', strokeWidth: 2 }}
          />
          {total > 0 && (
            <ReferenceDot
              x={top.month}
              y={top.revenue_cents}
              r={5}
              fill="#06d6a0"
              stroke="#fff"
              strokeWidth={2}
              label={{ value: shortMoney(top.revenue_cents), position: 'top', fill: '#073b4c', fontSize: 12, fontWeight: 600, fontFamily: 'var(--mono)' }}
            />
          )}
        </AreaChart>
      </div>
      <MonthTable name="Revenue won by month" months={months} value={(month) => money(month.revenue_cents)} />
    </figure>
  )
}

export function DealsWonChart({ months }: { months: Month[] }) {
  const top = best(months, (month) => month.count)
  const total = months.reduce((sum, month) => sum + month.count, 0)
  return (
    <figure style={{ margin: 0 }} data-chart="count">
      <figcaption className="hidden-text">
        Deals won by month: {plural(total, 'deal')} in the last 12 months.
        {total > 0 && ` The most in a month was ${top.count}, in ${monthAndYear(top.month)}.`}
      </figcaption>
      <div aria-hidden>
        <BarChart responsive className={styles.chart} data={months} accessibilityLayer={false} margin={{ top: 20, right: 6, bottom: 0, left: 6 }}>
          <XAxis
            dataKey="month"
            tickFormatter={(month: string) => monthName(month)[0]}
            tickLine={false}
            axisLine={false}
            tick={SMALL}
            interval={0}
            height={26}
            tickMargin={5}
          />
          <YAxis hide domain={[0, 'dataMax']} />
          <Tooltip content={<MonthTooltip />} cursor={{ fill: 'rgb(7 59 76 / 6%)' }} />
          <Bar dataKey="count" fill="#118ab2" radius={[4, 4, 0, 0]} maxBarSize={18}>
            <LabelList dataKey="count" position="top" style={{ ...NUMBERS, fill: '#48707a' }} />
          </Bar>
        </BarChart>
      </div>
      <MonthTable name="Deals won by month" months={months} value={(month) => plural(month.count, 'deal')} />
    </figure>
  )
}
