import { useId } from 'react'
import { AlertOctagon, Fan, Loader2, Power, Wrench } from 'lucide-react'
import { useData, useNow } from '../../data/store'
import { sensorState, timeAgo } from '../../lib/format'
import { Card, CardHeader } from '../ui/Card'
import Button from '../ui/Button'
import FanFixGuide from './FanFixGuide'

// Grain silo structure (DB: device_components) with the aeration fan: live drawing, fan control,
// auto mode and the "fan not working" fix guide.
// fan.simulated (Grain silo 1): no hardware, the fan runs while it is switched on.
// Real fan: Rwt stores the command, a module applies it and confirms (reported_on).

const CONFIRM_FRESH_MS = 3 * 60 * 1000

/** What the fan is really doing, from command + module confirmation + fault. */
export function fanState(fan, now = Date.now()) {
  if (!fan) return null
  const fresh = fan.reported_at && now - new Date(fan.reported_at).getTime() < CONFIRM_FRESH_MS
  if (fan.fault) {
    return {
      key: 'fault',
      tone: 'critical',
      label: 'Not working',
      detail:
        fan.fault === 'not_running'
          ? 'Switched on, but the silo module reports the fan is not turning.'
          : 'You reported that the fan is not working.',
    }
  }
  if (fan.simulated) {
    return fan.desired_on
      ? { key: 'running', tone: 'healthy', label: 'Running', detail: 'Pushing air up through the grain.' }
      : { key: 'off', tone: 'offline', label: 'Off', detail: 'Not running.' }
  }
  if (fan.desired_on && fresh && fan.reported_on) return { key: 'running', tone: 'healthy', label: 'Running', detail: 'Confirmed by the silo module.' }
  if (fan.desired_on) {
    return {
      key: 'starting',
      tone: 'warning',
      label: 'Switched on',
      detail: fan.reported_at
        ? 'Waiting for the silo module to confirm it is running.'
        : 'The silo module has not reported the fan yet (needs firmware with fan control).',
    }
  }
  if (fresh && fan.reported_on) return { key: 'stopping', tone: 'warning', label: 'Switching off', detail: 'Waiting for the silo module to stop it.' }
  return { key: 'off', tone: 'offline', label: 'Off', detail: 'Not running.' }
}

const TONE = {
  healthy: 'bg-healthy-soft text-healthy-ink',
  warning: 'bg-warning-soft text-warning-ink',
  critical: 'bg-critical-soft text-critical-ink',
  offline: 'bg-offline-soft text-offline-ink',
}
const GRAIN = {
  healthy: ['#fef3c7', '#fde68a'],
  warning: ['#fde68a', '#fbbf24'],
  critical: ['#fdba74', '#f87171'],
  none: ['#f5f5f4', '#e7e5e4'],
}

/** Cut-away drawing of the silo: grain coloured by temperature, probe reading, fan + air path. */
export function SiloDiagram({ temp, tempState, fan, state, onFanClick }) {
  const uid = useId().replace(/:/g, '')
  const running = state?.key === 'running'
  const pending = state?.key === 'starting'
  const fault = state?.key === 'fault'
  const [g1, g2] = GRAIN[tempState ?? 'none']
  const fanStroke = fault ? 'var(--color-critical)' : running ? 'var(--color-healthy)' : pending ? 'var(--color-warning)' : 'var(--color-muted)'
  const label = (x, y, text, anchor = 'start') => (
    <text x={x} y={y} textAnchor={anchor} fontSize="11" fontWeight="500" fill="var(--color-muted)">
      {text}
    </text>
  )
  return (
    <svg
      viewBox="0 0 410 420"
      className="mx-auto h-auto w-full max-w-md"
      role="img"
      aria-label={`Silo cut-away. Grain ${temp != null ? `${temp} °C` : 'temperature unknown'}. Aeration fan ${state?.label ?? 'unknown'}.`}
    >
      <defs>
        <linearGradient id={`grain-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={g1} />
          <stop offset="1" stopColor={g2} />
        </linearGradient>
        <pattern id={`corr-${uid}`} width="10" height="10" patternUnits="userSpaceOnUse">
          <line x1="5" y1="0" x2="5" y2="10" stroke="var(--color-line)" strokeWidth="1" />
        </pattern>
        <clipPath id={`bin-${uid}`}>
          <rect x="134" y="112" width="172" height="258" />
        </clipPath>
      </defs>

      {/* ground */}
      <line x1="0" y1="392" x2="410" y2="392" stroke="var(--color-line)" strokeWidth="2" />

      {/* roof + vent */}
      <polygon points="122,112 220,52 318,112" fill="var(--color-surface)" stroke="var(--color-muted)" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="206" y="36" width="28" height="16" rx="3" fill="var(--color-surface)" stroke="var(--color-muted)" strokeWidth="1.5" />
      <line x1="200" y1="36" x2="240" y2="36" stroke="var(--color-muted)" strokeWidth="2" strokeLinecap="round" />
      {running && (
        <g stroke="var(--color-healthy)" strokeWidth="1.75" fill="none" strokeLinecap="round" className="silo-air">
          <path d="M210 30 v-12 m-4 4 l4 -4 l4 4" />
          <path d="M230 30 v-12 m-4 4 l4 -4 l4 4" />
        </g>
      )}
      {label(246, 34, 'Roof vent')}

      {/* bin walls */}
      <rect x="130" y="112" width="180" height="262" fill={`url(#corr-${uid})`} stroke="var(--color-muted)" strokeWidth="1.5" />

      {/* grain with a peaked top */}
      <g clipPath={`url(#bin-${uid})`}>
        <polygon points="134,190 220,160 306,190 306,352 134,352" fill={`url(#grain-${uid})`} />
        {/* a few kernels for texture */}
        {Array.from({ length: 36 }, (_, k) => (
          <ellipse key={k} cx={146 + ((k * 37) % 150)} cy={200 + ((k * 53) % 140)} rx="2.4" ry="1.4" fill="#000" opacity="0.06" />
        ))}
        {/* air rising through the grain while the fan runs */}
        {running &&
          [160, 200, 240, 280].map((x, k) => (
            <path
              key={x}
              d={`M${x} 345 v-26 m-4 6 l4 -6 l4 6`}
              stroke="var(--color-healthy)"
              strokeWidth="1.75"
              fill="none"
              strokeLinecap="round"
              className="silo-air"
              style={{ animationDelay: `${k * 0.45}s` }}
            />
          ))}
      </g>
      {label(320, 230, 'Grain')}

      {/* aeration floor (plenum) */}
      <rect x="132" y="352" width="176" height="20" fill={running ? 'var(--color-healthy-soft)' : 'var(--color-bg)'} stroke="var(--color-muted)" strokeWidth="1" />
      <line x1="134" y1="352" x2="306" y2="352" stroke="var(--color-muted)" strokeWidth="2" strokeDasharray="4 4" />
      {label(320, 368, 'Aeration floor')}

      {/* temperature probe hanging from the roof */}
      <line x1="220" y1="60" x2="220" y2="262" stroke="var(--color-ink)" strokeWidth="1.5" />
      <circle cx="220" cy="266" r="5" fill="var(--color-ink)" />
      <g transform="translate(150 252)">
        <rect width="62" height="28" rx="6" fill="var(--color-surface)" stroke="var(--color-line)" />
        <text x="31" y="19" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--color-ink)">
          {temp != null ? `${temp} °C` : '– °C'}
        </text>
      </g>
      {label(232, 300, 'Temp probe')}

      {/* duct fan -> plenum */}
      <rect x="84" y="350" width="48" height="24" fill={running ? 'var(--color-healthy-soft)' : 'var(--color-surface)'} stroke="var(--color-muted)" strokeWidth="1.25" />
      {running && (
        <path d="M92 362 h28 m-6 -5 l6 5 l-6 5" stroke="var(--color-healthy)" strokeWidth="1.75" fill="none" strokeLinecap="round" className="silo-air-x" />
      )}

      {/* the fan: clickable, opens the controls / guide */}
      <g
        role="button"
        tabIndex={0}
        aria-label={`Aeration fan: ${state?.label ?? 'unknown'}`}
        onClick={onFanClick}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onFanClick?.())}
        className="cursor-pointer outline-none [&:focus-visible>circle:first-child]:stroke-[3]"
      >
        <circle cx="56" cy="362" r="30" fill="var(--color-surface)" stroke={fanStroke} strokeWidth="2" />
        {pending && <circle cx="56" cy="362" r="36" fill="none" stroke="var(--color-warning)" strokeWidth="1.5" strokeDasharray="4 5" className="silo-pending" />}
        <g className={running ? 'silo-fan-spin' : undefined} style={{ transformOrigin: '56px 362px' }}>
          {[0, 90, 180, 270].map((a) => (
            <path key={a} d="M56 362 C 60 350, 70 342, 78 342 C 76 352, 66 360, 56 362 Z" fill={fanStroke} opacity="0.85" transform={`rotate(${a} 56 362)`} />
          ))}
        </g>
        <circle cx="56" cy="362" r="5" fill="var(--color-surface)" stroke={fanStroke} strokeWidth="1.5" />
        {fault && (
          <g transform="translate(84 334)">
            <circle r="9" fill="var(--color-critical)" />
            <text y="4" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">!</text>
          </g>
        )}
      </g>
      {label(56, 314, fan?.name ?? 'Aeration fan', 'middle')}
    </svg>
  )
}

export default function SiloPanel({ machine, guideOpen, onOpenGuide, onCloseGuide }) {
  const { componentsFor, fanFor, setFan, setFanAuto, setFanFault } = useData()
  const now = useNow(15000)
  const parts = componentsFor(machine.id)
  const fan = fanFor(machine.id)
  if (!parts.length) return null

  const tempSensor = machine.sensors.find((s) => s.key === 'temperature')
  const state = fanState(fan, now)

  return (
    <Card>
      <CardHeader
        title="Silo and aeration fan"
        subtitle="How the silo is built, what the fan is doing, and how to fix it if it stops."
      />
      <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="rounded-lg bg-stone-50 p-3">
          <SiloDiagram
            temp={tempSensor?.value ?? null}
            tempState={tempSensor ? sensorState(tempSensor) : null}
            fan={fan}
            state={state}
            onFanClick={onOpenGuide}
          />
        </div>

        <div className="space-y-5">
          {fan && state && (
            <>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Fan className={`size-5 ${state.key === 'running' ? 'text-healthy-ink motion-safe:animate-spin' : 'text-muted'}`} aria-hidden />
                  <h3 className="font-semibold">{fan.name}</h3>
                  {fan.simulated && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-muted">Simulated</span>}
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[state.tone]}`}>
                    {state.key === 'starting' && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                    {state.key === 'fault' && <AlertOctagon className="size-3.5" aria-hidden />}
                    {state.label}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {state.detail}
                  {fan.reported_at && ` Last report ${timeAgo(new Date(fan.reported_at).getTime())}`}
                  {fan.reported_rpm != null && ` · ${Math.round(fan.reported_rpm)} rpm`}
                </p>
                {fan.desired_at && (
                  <p className="mt-0.5 text-xs text-muted">
                    {fan.desired_on ? 'Switched on' : 'Switched off'}{' '}
                    {{ user: 'by you', auto: 'by Auto', ai: 'from the AI suggestion' }[fan.desired_by] ?? ''}{' '}
                    {timeAgo(new Date(fan.desired_at).getTime())}
                  </p>
                )}
              </div>

              <Button
                size="lg"
                variant={fan.desired_on ? 'secondary' : 'primary'}
                onClick={() => setFan(fan, !fan.desired_on)}
                className="w-full sm:w-auto"
              >
                <Power className="size-4" aria-hidden /> {fan.desired_on ? 'Turn fan off' : 'Turn fan on'}
              </Button>

              <div className="flex items-start justify-between gap-4 rounded-lg border border-line p-4">
                <div>
                  <p id={`fan-auto-${fan.id}`} className="text-sm font-semibold">
                    Auto fan
                  </p>
                  <p className="mt-0.5 text-sm text-muted">
                    Turns on at {fan.auto_on_c} °C and off again at {fan.auto_off_c} °C. A fan you switched on yourself stays on.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={fan.auto_mode}
                  aria-labelledby={`fan-auto-${fan.id}`}
                  onClick={() => setFanAuto(fan, !fan.auto_mode)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    fan.auto_mode ? 'bg-brand' : 'bg-stone-300'
                  }`}
                >
                  <span
                    aria-hidden
                    className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${fan.auto_mode ? 'translate-x-6' : 'translate-x-1'}`}
                  />
                </button>
              </div>

              {state.key === 'fault' ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-critical/30 bg-critical-soft p-4 text-sm text-critical-ink">
                  <AlertOctagon className="size-4 shrink-0" aria-hidden />
                  <span className="flex-1">The fan is not cooling the grain. Follow the fix guide.</span>
                  {!guideOpen && (
                    <Button size="sm" variant="danger" onClick={onOpenGuide}>
                      <Wrench className="size-4" aria-hidden /> Fix guide
                    </Button>
                  )}
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await setFanFault(fan, 'reported')
                    onOpenGuide()
                  }}
                >
                  <Wrench className="size-4" aria-hidden /> Fan not working?
                </Button>
              )}
            </>
          )}

          <div>
            <h3 className="text-sm font-semibold">Silo parts</h3>
            <ul className="mt-2 divide-y divide-line text-sm">
              {parts.map((p) => (
                <li key={p.id} className="py-2">
                  <span className="font-medium">{p.name}</span>
                  {p.specs?.role && <p className="text-xs text-muted">{p.specs.role}</p>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {guideOpen && fan && (
        <div className="border-t border-line p-5">
          <FanFixGuide
            fan={fan}
            onClose={onCloseGuide}
            onLockout={async () => {
              if (fan.desired_on) await setFan(fan, false)
              if (fan.auto_mode) await setFanAuto(fan, false)
            }}
            onFixed={async () => {
              if (await setFanFault(fan, null)) onCloseGuide()
            }}
          />
        </div>
      )}
    </Card>
  )
}
