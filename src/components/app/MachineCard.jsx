import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { StatusPill } from '../ui/Status'
import Sparkline from './Sparkline'
import { timeAgo } from '../../lib/format'

// `live`: the number, the status pill and the sparkline all follow the same made-up readings
// (see Sparkline and liveSensor.js), so the status changes when the data does.
// `preview`: a display-only copy for the marketing pages. It is a plain box, not a link, so it
// cannot be clicked, focused or tabbed to, and it never leads anywhere. The number and graph sit in
// their own inset panel so the graph is easy to read.
export default function MachineCard({ preview = false, ...props }) {
  return preview ? <PreviewCard {...props} /> : <AppCard {...props} />
}

/**
 * The card on the real dashboard and Machines page: a link to the machine. It looks the same as the
 * home page's preview card (inset panel, filled smooth line, dot on the latest reading), but draws the
 * machine's own readings, so its number, status and graph always agree with the rest of the app.
 */
function AppCard({ machine, live = false }) {
  const s = machine.sensors[0]
  const offline = machine.status === 'offline'
  const liveOn = live && !offline && Boolean(s)
  const [reading, setReading] = useState(null)
  const [chartRef, chartW] = useWidth(240)
  const showLive = liveOn && reading
  const status = showLive ? reading.status : machine.status
  return (
    <Link
      to={`/app/machines/${machine.id}`}
      className="group block rounded-xl bg-surface p-4 shadow-card transition-shadow hover:shadow-card-hover focus-visible:outline-2 focus-visible:outline-brand sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold group-hover:text-brand">{machine.name}</h3>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
            <MapPin className="size-3 shrink-0" strokeWidth={1.5} aria-hidden />
            {machine.location}
          </p>
        </div>
        <StatusPill status={status} className="transition-colors duration-1000" />
      </div>
      {!s ? (
        <p className="mt-4 text-sm text-muted">
          {machine.sensorMode === 'waiting' ? 'Sensor module added · waiting for first reading' : 'No sensor module'}
        </p>
      ) : (
        <div className="mt-4 rounded-lg border border-line bg-stone-100 p-3">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="text-stone-600">{s.label}</span>
            <span className="text-muted">recent</span>
          </div>
          {offline ? (
            <div className="mt-0.5 text-sm font-medium text-offline-ink">Last seen {timeAgo(machine.lastSeen)}</div>
          ) : (
            <div className="text-2xl font-semibold tabular-nums">
              {showLive ? reading.value.toFixed(2) : s.value} <span className="text-sm font-medium text-muted">{s.unit}</span>
            </div>
          )}
          <div ref={chartRef} className="mt-2">
            <Sparkline
              data={s.history}
              status={offline ? 'offline' : status}
              live={liveOn}
              sensor={s}
              initialStatus={machine.status}
              onReading={setReading}
              width={chartW}
              height={58}
              fill
              dot
              smooth
              fade
              strokeWidth={2}
            />
          </div>
        </div>
      )}
    </Link>
  )
}

/**
 * Width of an element in whole pixels, kept up to date as it resizes (the graph fills its panel).
 * It hands back a callback ref, so a graph that only appears later (a machine's first reading
 * arriving) still gets measured.
 */
function useWidth(fallback) {
  const [el, setEl] = useState(null)
  const [width, setWidth] = useState(fallback)
  useEffect(() => {
    if (!el) return undefined
    const measure = () => {
      const w = Math.floor(el.clientWidth)
      if (w > 0) setWidth(w)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [setEl, width]
}

/** The home-page preview card: not a link, with the label, number and graph in a pale inset panel. */
function PreviewCard({ machine, live = false }) {
  const s = machine.sensors[0]
  const [reading, setReading] = useState(null)
  const [chartRef, chartW] = useWidth(240)
  const liveOn = live && Boolean(s)
  const showLive = liveOn && reading
  const status = showLive ? reading.status : machine.status
  return (
    <div className="block cursor-default select-none rounded-xl bg-surface p-4 shadow-card sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold">{machine.name}</h3>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
            <MapPin className="size-3 shrink-0" strokeWidth={1.5} aria-hidden />
            {machine.location}
          </p>
        </div>
        {/* The label's colours blend over a second too, in step with the graph */}
        <StatusPill status={status} className="transition-colors duration-1000" />
      </div>
      {s && (
        <div className="mt-4 rounded-lg border border-line bg-stone-100 p-3">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="text-stone-600">{s.label}</span>
            <span className="text-muted">recent</span>
          </div>
          <div className="text-2xl font-semibold tabular-nums">
            {showLive ? reading.value.toFixed(2) : s.value}{' '}
            <span className="text-sm font-medium text-muted">{s.unit}</span>
          </div>
          <div ref={chartRef} className="mt-2">
            <Sparkline
              data={s.history}
              status={status}
              live={liveOn}
              sensor={s}
              initialStatus={machine.status}
              onReading={setReading}
              width={chartW}
              height={58}
              fill
              dot
              smooth
              fade
              strokeWidth={2}
            />
          </div>
        </div>
      )}
    </div>
  )
}
