import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { StatusPill } from '../ui/Status'
import Sparkline from './Sparkline'
import { timeAgo } from '../../lib/format'

// `live`: the number, the status pill and the sparkline all follow the same made-up readings
// (see Sparkline and liveSensor.js), so the status changes when the data does.
export default function MachineCard({ machine, live = false }) {
  const s = machine.sensors[0]
  const offline = machine.status === 'offline'
  const liveOn = live && !offline && Boolean(s)
  const [reading, setReading] = useState(null)
  const showLive = liveOn && reading
  const status = showLive ? reading.status : machine.status
  return (
    <Link
      to={`/app/machines/${machine.id}`}
      className="group block rounded-xl bg-surface p-5 shadow-card transition-shadow hover:shadow-card-hover focus-visible:outline-2 focus-visible:outline-brand"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold group-hover:text-brand">{machine.name}</h3>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
            <MapPin className="size-3 shrink-0" strokeWidth={1.5} aria-hidden />
            {machine.location}
          </p>
        </div>
        <StatusPill status={status} />
      </div>
      {!s ? (
        <p className="mt-4 text-sm text-muted">
          {machine.sensorMode === 'waiting' ? 'Sensor module added · waiting for first reading' : 'No sensor module'}
        </p>
      ) : (
      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <div className="text-xs text-muted">{s.label}</div>
          {offline ? (
            <div className="mt-0.5 text-sm font-medium text-offline-ink">Last seen {timeAgo(machine.lastSeen)}</div>
          ) : (
            <div className="mt-0.5 text-2xl font-semibold tabular-nums">
              {showLive ? reading.value.toFixed(2) : s.value} <span className="text-sm font-medium text-muted">{s.unit}</span>
            </div>
          )}
        </div>
        <Sparkline
          data={s.history}
          status={offline ? 'offline' : status}
          live={liveOn}
          sensor={s}
          initialStatus={machine.status}
          onReading={setReading}
        />
      </div>
      )}
    </Link>
  )
}
