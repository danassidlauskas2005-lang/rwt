import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, Minus, Wrench } from 'lucide-react'
import { Card, CardHeader } from '../ui/Card'
import { StatusDot, STATUS } from '../ui/Status'
import { fmtTime, sensorState } from '../../lib/format'
import { OUTCOMES } from '../../data/mock'
import { CELLS, changePct, hourlyPeaks, level, linePath, pickSensor, repairsByCell, windowEnd, yMaxFor, yOf } from '../../lib/partsMath'

// "Parts, last 24 hours": every machine with a sensor gets a row, healthy ones included, so a part
// that is slowly drifting can be noticed before it breaks.
//   background: one cell per clock hour (the highest reading in that hour): green while normal, yellow
//               over the normal limit, red over the critical limit
//   line:       the actual readings on top, with the normal limit dashed
//   wrench:     a blue badge inside the hour in which the part was repaired
//   right:      the reading now and the change since the start of the window
// The maths lives in lib/partsMath.js (tested on its own); this file only draws.

const W = 240 // chart units; the SVG stretches to the column width
const H = 32
const MAX_ROWS = 8
// Cell colours by level (see partsMath.level): green, yellow, red, and a pale grey for "no reading"
const FILL = ['#7fd6b2', '#f6c453', '#ec5b5b', '#f5f5f4']
const fill = (lv) => (lv < 0 ? FILL[3] : FILL[lv])
const REPAIR_BLUE = '#2563eb' // the same blue as the "In repair" status
const FLAT = 5 // a change under 5% reads as "steady"
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
const STATE_WORDS = { healthy: 'within its normal range', warning: 'above normal', critical: 'above its critical limit' }
// Words for a cell's colour, so the strip never relies on colour alone
const CELL_WORDS = ['normal', 'over normal', 'over critical']

// "Repaired 14:20, bearing wear, fixed" (several repairs in one hour are joined with " and ")
const repairLine = (list) =>
  list.map((r) => `Repaired ${fmtTime(r.completedAt)}${r.rootCause ? `, ${String(r.rootCause).toLowerCase()}` : ''}${OUTCOMES[r.outcome] ? `, ${OUTCOMES[r.outcome].toLowerCase()}` : ''}`).join(' and ')

const fmtVal = (n) => Number(n).toFixed(2)

// A rising reading is the worrying direction for vibration and temperature, so up is amber, down is green
function Change({ pct }) {
  if (pct === null) {
    return (
      <span className="text-xs text-muted" title="Less than 12 hours of readings so far">
        new
      </span>
    )
  }
  const flat = Math.abs(pct) < FLAT
  const Icon = flat ? Minus : pct > 0 ? ArrowUp : ArrowDown
  const tone = flat ? 'text-muted' : pct > 0 ? 'text-warning-ink' : 'text-healthy-ink'
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${tone}`} title="Change over the last 24 hours">
      <Icon className="size-3" aria-hidden />
      {pct > 0 ? '+' : ''}
      {pct}%
    </span>
  )
}

function PartRow({ row, activeHour, setActive }) {
  const { m, s, cells, line, yMax, pct, byCell } = row
  const state = sensorState(s)
  const val = fmtVal(s.value)
  const change = pct === null ? 'not enough readings yet for a 24 hour change' : `${pct > 0 ? 'up' : pct < 0 ? 'down' : 'unchanged'} ${Math.abs(pct)} percent over 24 hours`
  const repairCount = [...byCell.values()].reduce((n, list) => n + list.length, 0)
  const repairNote = repairCount ? ` ${repairCount === 1 ? 'One repair' : `${repairCount} repairs`} in this period, marked with a wrench.` : ''
  const summary = `${m.name}, ${s.label}: now ${val} ${s.unit}, ${STATE_WORDS[state]}, ${change}.${repairNote} Use the arrow keys to read each hour.`

  const cell = activeHour === null ? null : cells[activeHour]
  const hourRepairs = activeHour === null ? null : byCell.get(activeHour)
  const readout =
    cell &&
    `${activeHour === CELLS - 1 ? 'This hour' : fmtTime(cell.start)} · ${
      cell.peak === null ? 'no reading' : `highest ${fmtVal(cell.peak)} ${s.unit}, ${CELL_WORDS[level(cell.peak, s.normalMax, s.warnMax)]}`
    }${hourRepairs ? ` · ${repairLine(hourRepairs)}` : ''}`

  const hourAt = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    return clamp(Math.floor(((e.clientX - r.left) / r.width) * CELLS), 0, CELLS - 1)
  }
  const move = (delta) => setActive((a) => ({ id: m.id, hour: clamp((a?.id === m.id ? a.hour : CELLS - 1) + delta, 0, CELLS - 1) }))

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2 sm:grid-cols-[9rem_minmax(0,1fr)_9rem]">
      <Link
        to={`/app/machines/${m.id}`}
        className="col-start-1 row-start-1 flex min-h-11 min-w-0 flex-col justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span className="flex items-center gap-2 text-sm font-medium hover:underline">
          <StatusDot status={m.status} />
          <span className="sr-only">{STATUS[m.status]?.label}:</span>
          <span className="truncate">{m.name}</span>
        </span>
        <span className="pl-[18px] text-xs text-muted">{s.label}</span>
      </Link>

      <div className="col-span-2 row-start-2 sm:col-span-1 sm:col-start-2 sm:row-start-1">
        <div className="relative">
          {readout && (
            <span
              aria-hidden
              className="pointer-events-none absolute bottom-full z-10 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs tabular-nums text-white shadow-lg"
              style={{ left: `${clamp(((activeHour + 0.5) / CELLS) * 100, 20, 80)}%` }}
            >
              {readout}
            </span>
          )}
          <div
            tabIndex={0}
            data-part-chart
            role="group"
            aria-label={summary}
            onPointerMove={(e) => setActive({ id: m.id, hour: hourAt(e) })}
            onPointerDown={(e) => setActive({ id: m.id, hour: hourAt(e) })}
            // a finger lifting is not "leaving"; only a mouse leaving hides the readout
            onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
            onFocus={() => setActive((a) => (a?.id === m.id ? a : { id: m.id, hour: CELLS - 1 }))}
            onBlur={() => setActive(null)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') (e.preventDefault(), move(-1))
              else if (e.key === 'ArrowRight') (e.preventDefault(), move(1))
              else if (e.key === 'Escape') setActive(null)
            }}
            className="touch-pan-y rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1"
          >
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-8 w-full overflow-hidden rounded-md" aria-hidden>
              {cells.map((c, i) => (
                <rect
                  key={c.start}
                  x={(i * W) / CELLS}
                  y="0"
                  width={W / CELLS + 0.4}
                  height={H}
                  shapeRendering="crispEdges"
                  style={{ fill: fill(level(c.peak, s.normalMax, s.warnMax)) }}
                />
              ))}
              <line
                x1="0"
                x2={W}
                y1={yOf(s.normalMax, yMax, H)}
                y2={yOf(s.normalMax, yMax, H)}
                stroke="#57534e"
                strokeWidth="1"
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
                opacity="0.75"
              />
              <path d={line} fill="none" stroke="#1c1917" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              {activeHour !== null && (
                <rect
                  x={(activeHour * W) / CELLS + 0.6}
                  y="0.6"
                  width={W / CELLS - 1.2}
                  height={H - 1.2}
                  fill="none"
                  stroke="#1c1917"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                  rx="1"
                />
              )}
            </svg>
            {/* One wrench per repair hour, centred in its cell. It is drawn here and not inside the SVG,
                which is stretched to the column width and would squash a round badge. The chart's own
                pointer handlers still receive the touch, so hovering the badge reads that hour. */}
            {[...byCell.entries()].map(([i, list]) => (
              <span
                key={i}
                aria-hidden
                className="pointer-events-none absolute top-1/2 z-[1] grid size-[18px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-white shadow-[0_0_0_2px_#fff]"
                style={{ left: `${((i + 0.5) / CELLS) * 100}%`, background: REPAIR_BLUE }}
                title={repairLine(list)}
              >
                <Wrench className="size-2.5" strokeWidth={2.75} />
                {list.length > 1 && (
                  <span className="absolute -right-1.5 -top-1.5 grid size-3.5 place-items-center rounded-full bg-ink text-[9px] font-bold leading-none">{list.length}</span>
                )}
              </span>
            ))}
          </div>
          <span className="sr-only" aria-live="polite">
            {readout}
          </span>
        </div>
      </div>

      <div className="col-start-2 row-start-1 flex items-baseline justify-end gap-2 text-right sm:col-start-3">
        <span className="text-sm font-semibold tabular-nums">
          {val}
          <span className="ml-1 text-xs font-normal text-muted">{s.unit}</span>
        </span>
        <Change pct={pct} />
      </div>
    </li>
  )
}

export default function PartsOverview({ machines, repairs = [] }) {
  // Which hour of which row the pointer or keyboard is on: one readout at a time
  const [active, setActive] = useState(null)

  // A readout opened by a tap would otherwise stay until another chart is tapped (a finger lifting is
  // not "leaving", and phones do not always blur a tapped element). Touching anywhere else closes it.
  useEffect(() => {
    if (!active) return
    const away = (e) => {
      if (!e.target.closest?.('[data-part-chart]')) setActive(null)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [active])

  const { rows, silent } = useMemo(() => {
    const now = Date.now()
    const repairsOf = (id) => repairs.filter((r) => r.machineId === id)
    const rows = []
    const silent = []
    // `machines` arrive already sorted by attention. Offline machines and machines with no readings
    // have nothing to draw, so they are listed in one line underneath instead of as empty rows.
    for (const m of machines) {
      const s = m.status === 'offline' ? null : pickSensor(m.sensors)
      if (!s) {
        silent.push(m)
        continue
      }
      const { cells, first, span } = hourlyPeaks(s.history, windowEnd(s, now))
      const yMax = yMaxFor(s)
      rows.push({
        m,
        s,
        cells,
        yMax,
        line: linePath(s.history, first, span, W, H, yMax),
        pct: changePct(s.history, s.value),
        byCell: repairsByCell(repairsOf(m.id), first, span),
      })
    }
    return { rows, silent }
  }, [machines, repairs])

  if (!rows.length && !silent.length) return null
  const shown = rows.slice(0, MAX_ROWS)

  return (
    <Card>
      <CardHeader
        title="Parts, last 24 hours"
        subtitle="One cell per hour, newest on the right"
        action={
          <Link to="/app/machines" className="-my-3 inline-block py-3 text-sm font-medium text-brand hover:underline">
            View all
          </Link>
        }
      />
      {shown.length > 0 ? (
        <ul className="divide-y divide-line px-5">
          {shown.map((row) => (
            <PartRow key={row.m.id} row={row} activeHour={active?.id === row.m.id ? active.hour : null} setActive={setActive} />
          ))}
        </ul>
      ) : (
        <p className="px-5 py-6 text-sm text-muted">No machine is sending readings yet.</p>
      )}

      {(rows.length > MAX_ROWS || silent.length > 0) && (
        <p className="border-t border-line px-5 py-3 text-sm text-muted">
          {rows.length > MAX_ROWS && `${rows.length - MAX_ROWS} more with readings. `}
          {silent.length > 0 &&
            `${silent.length} ${silent.length === 1 ? 'machine is' : 'machines are'} not reporting readings: ${silent
              .slice(0, 3)
              .map((m) => m.name)
              .join(', ')}${silent.length > 3 ? ` and ${silent.length - 3} more` : ''}.`}
        </p>
      )}

      <div className="border-t border-line px-5 py-3 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {[
            ['Normal', FILL[0]],
            ['Over normal', FILL[1]],
            ['Over critical', FILL[2]],
          ].map(([label, color]) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-3 rounded-sm" style={{ background: color }} aria-hidden />
              {label}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span className="grid size-4 place-items-center rounded-full text-white" style={{ background: REPAIR_BLUE }} aria-hidden>
              <Wrench className="size-2.5" strokeWidth={2.75} />
            </span>
            Repaired
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3 border-t border-dashed border-stone-600" aria-hidden />
            Normal limit
          </span>
        </div>
        <p className="mt-2">Hover, tap or use the arrow keys to read a single hour.</p>
      </div>
    </Card>
  )
}
