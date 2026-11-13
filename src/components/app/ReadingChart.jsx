import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { fmtTime } from '../../lib/format'

// Bands per DESIGN.md: normal = light emerald, warning = amber 15%, critical = dashed red line
export default function ReadingChart({ sensor, height = 280 }) {
  const { history, normalMax, warnMax, unit, label } = sensor
  const maxV = Math.max(...history.map((d) => d.v), warnMax)
  const top = Math.ceil(maxV * 1.15)

  return (
    <div style={{ height }} role="img" aria-label={`${label} over the last 24 hours`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={history} margin={{ top: 8, right: 12, bottom: 0, left: -8 }}>
          <defs>
            <linearGradient id="readingFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#44403c" stopOpacity={0.14} />
              <stop offset="100%" stopColor="#44403c" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#e7e5e4" vertical={false} />
          <ReferenceArea y1={0} y2={normalMax} fill="#10b981" fillOpacity={0.07} ifOverflow="extendDomain" />
          <ReferenceArea y1={normalMax} y2={warnMax} fill="#f59e0b" fillOpacity={0.15} />
          <ReferenceLine
            y={warnMax}
            stroke="#dc2626"
            strokeDasharray="5 4"
            label={{ value: `Critical ${warnMax} ${unit}`, position: 'insideTopRight', fill: '#b91c1c', fontSize: 11 }}
          />
          <XAxis
            dataKey="t"
            tickFormatter={fmtTime}
            tick={{ fill: '#78716c', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            minTickGap={40}
          />
          <YAxis
            domain={[0, top]}
            tick={{ fill: '#78716c', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
          <Tooltip
            labelFormatter={fmtTime}
            formatter={(v) => [`${v} ${unit}`, label]}
            contentStyle={{ borderRadius: 8, border: '1px solid #e7e5e4', fontSize: 13 }}
          />
          <Area
            type="monotone"
            dataKey="v"
            stroke="#44403c"
            strokeWidth={2}
            fill="url(#readingFill)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
