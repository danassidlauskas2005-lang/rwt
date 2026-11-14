import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  CheckCircle2,
  MapPin,
  MessageSquareWarning,
  Trash2,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react'
import { canEmailAlerts, sensorOffline, useData, useNow } from '../../data/store'
import { useAuth } from '../../data/auth'
import EmailAlerts from '../../components/app/EmailAlerts'
import { Card, CardHeader } from '../../components/ui/Card'
import { STATUS, StatusPill } from '../../components/ui/Status'
import Button from '../../components/ui/Button'
import ReadingChart from '../../components/app/ReadingChart'
import WhyNote from '../../components/app/WhyNote'
import AiAssistant from '../../components/app/AiAssistant'
import SensorModules from '../../components/app/SensorModules'
import SiloPanel from '../../components/app/SiloPanel'
import RemoveMachineDialog from '../../components/app/RemoveMachineDialog'
import { OUTCOMES } from '../../data/mock'
import { alertMessage, fmtDate, fmtTime, sensorState, timeAgo } from '../../lib/format'

// The end of the repair flow: say what just happened, in the machine's own words
function RepairBanner({ machine, repaired, onClose }) {
  const fixed = repaired.outcome === 'fixed'
  const Icon = fixed ? CheckCircle2 : AlertTriangle
  const headline = fixed
    ? `Repair logged. ${machine.name} is healthy again.`
    : repaired.outcome === 'temporary'
      ? `Repair logged. ${machine.name} is running again, but keep an eye on it.`
      : `Repair logged. ${machine.name} needs a follow-up visit.`
  return (
    <div
      role="status"
      className={`toast-in flex items-start gap-3 rounded-xl border p-4 ${
        fixed ? 'border-healthy/30 bg-healthy-soft text-healthy-ink' : 'border-warning/40 bg-warning-soft text-warning-ink'
      }`}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{headline}</p>
        <p className="mt-0.5 text-sm">
          {repaired.rootCause} · {repaired.minutes} min · {OUTCOMES[repaired.outcome]}
        </p>
        <Link to="/app/repairs" className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 md:min-h-9">
          View in the repair log
        </Link>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss"
        className="-m-2 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  )
}

// Report a problem by hand: works for any machine, with or without sensors
function ReportProblem({ machine, onDone }) {
  const { reportProblem } = useData()
  const [form, setForm] = useState({ title: '', description: '', severity: 'medium' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }))
  const ok = form.title.trim() && form.description.trim()
  const submit = async (e) => {
    e.preventDefault()
    if (!ok) return
    setBusy(true)
    const a = await reportProblem(machine.id, { title: form.title.trim(), description: form.description.trim(), severity: form.severity })
    setBusy(false)
    if (a) onDone(a)
  }
  const input =
    'mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft'
  const chip = (on) =>
    `inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${
      on ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-ink hover:border-stone-300'
    }`
  return (
    <Card>
      <form onSubmit={submit} className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Report a problem</h2>
          <button type="button" onClick={() => onDone(null)} aria-label="Close" className="grid size-10 place-items-center rounded-lg text-muted hover:bg-stone-100">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <label className="block text-sm font-semibold">
          What is wrong? *
          <input value={form.title} onChange={set('title')} placeholder="e.g. Engine overheats after 20 minutes" className={input} />
        </label>
        <label className="block text-sm font-semibold">
          Details *
          <textarea rows={3} value={form.description} onChange={set('description')} placeholder="When does it happen, sounds, warning lights, what you already checked" className={input} />
        </label>
        <fieldset>
          <legend className="text-sm font-semibold">How urgent?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[
              ['low', 'Low'],
              ['medium', 'Medium'],
              ['high', 'High'],
              ['critical', 'Critical'],
            ].map(([k, l]) => (
              <button key={k} type="button" className={chip(form.severity === k)} aria-pressed={form.severity === k} onClick={() => set('severity')(k)}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
        <Button type="submit" disabled={!ok || busy}>
          {busy ? 'Saving…' : 'Report and ask AI'}
        </Button>
      </form>
    </Card>
  )
}

export default function MachineDetail() {
  const { id } = useParams()
  const { machineById, alerts, repairs, loading, removeMachine } = useData()
  const navigate = useNavigate()
  const machine = machineById(id)
  const [removing, setRemoving] = useState(false)
  const [sensorKey, setSensorKey] = useState(machine?.sensors[0]?.key)
  // Set by the repair form when it sends you here after "Mark resolved"
  const repaired = useLocation().state?.repaired
  const [bannerOpen, setBannerOpen] = useState(true)
  // ?alert=<id> picks which open alert the AI assistant works on (default: the newest)
  const [params, setParams] = useSearchParams()
  const [reporting, setReporting] = useState(false)
  const now = useNow(30000)
  const { user } = useAuth()
  // Fan fix guide (silo): opened from the silo drawing, "Fan not working?" or an AI suggestion
  const [fanGuide, setFanGuide] = useState(false)
  const openFanGuide = () => {
    setFanGuide(true)
    setTimeout(() => document.getElementById('fan-guide')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  if (!machine && loading) return <p className="py-20 text-center text-sm text-muted">Loading…</p>
  if (!machine) {
    return (
      <div className="py-20 text-center">
        <p className="font-semibold">Machine not found.</p>
        <Button to="/app/machines" variant="secondary" className="mt-4">Back to machines</Button>
      </div>
    )
  }

  const sensor = machine.sensors.find((s) => s.key === sensorKey) ?? machine.sensors[0] ?? null
  const myAlerts = alerts.filter((a) => a.machineId === id)
  const assigned = myAlerts.find((a) => a.state === 'assigned')
  const activeAlerts = myAlerts.filter((a) => a.state !== 'resolved').sort((x, y) => y.createdAt - x.createdAt)
  const aiAlert = activeAlerts.find((a) => a.id === params.get('alert')) ?? activeAlerts[0]

  // What goes with the machine if it is removed, for the confirm question
  const removeCounts = {
    alerts: myAlerts.length,
    repairs: repairs.filter((r) => r.machineId === id).length,
    sensorModules: machine.sensorNodes?.length ?? 0,
  }

  const timeline = [
    ...myAlerts.map((a) => ({ kind: 'alert', t: a.createdAt, a })),
    ...repairs.filter((r) => r.machineId === id).map((r) => ({ kind: 'repair', t: r.completedAt, r })),
  ].sort((x, y) => y.t - x.t)

  return (
    <div className="space-y-6">
      <Link to="/app/machines" className="-my-2.5 inline-flex items-center gap-1 py-2.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Machines
      </Link>

      {repaired && bannerOpen && <RepairBanner machine={machine} repaired={repaired} onClose={() => setBannerOpen(false)} />}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">{machine.name}</h1>
            <StatusPill status={machine.status} />
          </div>
          <p className="mt-1 flex items-center gap-1 text-sm text-muted">
            {machine.type} · <MapPin className="size-3.5" aria-hidden /> {machine.location}
            {machine.sensorMode === 'none' && ' · No sensor module'}
            {machine.sensorMode === 'simulated' && ' · Sample data'}
          </p>
          {sensorOffline(machine, now) && (
            <p role="status" className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-offline-ink">
              <WifiOff className="size-3.5" aria-hidden /> Sensor offline · last reading {timeAgo(machine.lastSeen)}
            </p>
          )}
          <button
            type="button"
            onClick={() => setRemoving(true)}
            className="-ml-2 mt-2 flex w-fit min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-critical-ink transition-[color,background-color,scale] hover:bg-critical-soft active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-critical md:min-h-10"
          >
            <Trash2 className="size-4" aria-hidden /> Remove machine
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {!reporting && (
            <Button variant={assigned ? 'secondary' : 'primary'} size="lg" onClick={() => setReporting(true)}>
              <MessageSquareWarning className="size-4" aria-hidden /> Report a problem
            </Button>
          )}
          {assigned && (
            <Button to={`/app/alerts/${assigned.id}/repair`} size="lg">
              <Wrench className="size-4" aria-hidden /> Log repair
            </Button>
          )}
        </div>
      </div>

      {reporting && (
        <ReportProblem
          machine={machine}
          onDone={(a) => {
            setReporting(false)
            if (a) setParams({ alert: a.id }, { replace: true })
          }}
        />
      )}

      {aiAlert && (
        <div className="space-y-3">
          {activeAlerts.length > 1 && (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Open alerts">
              {activeAlerts.map((a) => (
                <button
                  key={a.id}
                  role="tab"
                  aria-selected={a.id === aiAlert.id}
                  onClick={() => setParams({ alert: a.id }, { replace: true })}
                  className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${
                    a.id === aiAlert.id ? 'border-brand bg-brand text-white' : 'border-line bg-surface hover:border-stone-300'
                  }`}
                >
                  {a.title || 'Alert'} · {timeAgo(a.createdAt)}
                </button>
              ))}
            </div>
          )}
          <AiAssistant key={aiAlert.id} alert={aiAlert} machine={machine} onOpenFanGuide={openFanGuide} />
        </div>
      )}

      {sensor && (
        <>
      {/* Sensor tiles double as chart tabs */}
      <div className="grid gap-4 sm:grid-cols-2" role="tablist" aria-label="Sensors">
        {machine.sensors.map((s) => {
          const st = sensorState(s)
          const on = s.key === sensor.key
          return (
            <button
              key={s.key}
              role="tab"
              aria-selected={on}
              onClick={() => setSensorKey(s.key)}
              className={`rounded-xl border bg-surface p-5 text-left shadow-card transition-[box-shadow,border-color] ${
                on ? 'border-brand ring-2 ring-brand-soft' : 'border-transparent hover:shadow-card-hover'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted">{s.label}</span>
                <StatusPill status={st} />
              </div>
              <div className="mt-2 text-3xl font-semibold tabular-nums">
                {s.value} <span className="text-base font-medium text-muted">{s.unit}</span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Normal up to {s.normalMax} {s.unit} · critical above {s.warnMax} {s.unit}
              </p>
              {s.live && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                  <span className={`size-2 rounded-full ${sensorOffline(machine, now) ? 'bg-stone-400' : 'bg-healthy'}`} aria-hidden />
                  {sensorOffline(machine, now) ? 'Offline' : 'Live'} · last reading {timeAgo(machine.lastSeen)}
                </p>
              )}
            </button>
          )
        })}
      </div>

      <Card>
        <CardHeader
          title={`${sensor.label} — last 24 hours`}
          subtitle={`Green = normal (up to ${sensor.normalMax} ${sensor.unit}) · amber = warning · dashed red = critical (${sensor.warnMax} ${sensor.unit})${sensor.live ? ' · live' : ''}`}
        />
        <div className="p-3 sm:p-5">
          <WhyNote id="chart" method="detection" className="mb-4" />
          <ReadingChart sensor={sensor} />
        </div>
      </Card>
        </>
      )}

      <SiloPanel machine={machine} guideOpen={fanGuide} onOpenGuide={openFanGuide} onCloseGuide={() => setFanGuide(false)} />

      <SensorModules machine={machine} />

      {canEmailAlerts(machine, user) && <EmailAlerts machine={machine} />}

      <Card>
        <CardHeader title="History" subtitle="Alerts and repairs for this machine" />
        {timeline.length ? (
          <ol className="relative px-5 py-5">
            {timeline.map((e, i) => {
              const isAlert = e.kind === 'alert'
              const tone = isAlert ? (e.a.state === 'resolved' ? 'healthy' : e.a.severity) : 'repair'
              const Icon = isAlert ? BellRing : Wrench
              return (
                <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < timeline.length - 1 && <span className="absolute left-4 top-9 bottom-0 w-px bg-line" />}
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full ${STATUS[tone].pill}`}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 pt-1">
                    <p className="text-sm font-medium">
                      {isAlert ? alertMessage(e.a, machine) : `Repair: ${e.r.rootCause}`}
                    </p>
                    {!isAlert && <p className="mt-0.5 text-sm text-stone-700">{e.r.actions}</p>}
                    <p className="mt-0.5 text-xs text-muted">
                      {fmtDate(e.t)} {fmtTime(e.t)} · {timeAgo(e.t)}
                      {!isAlert && ` · ${e.r.engineer} · ${OUTCOMES[e.r.outcome]}`}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-muted">No alerts or repairs yet.</p>
        )}
      </Card>

      <RemoveMachineDialog
        open={removing}
        machine={machine}
        counts={removeCounts}
        onClose={() => setRemoving(false)}
        onConfirm={() =>
          // Leave for the list as soon as the database confirms; the list shows a "removed" note
          removeMachine(id, { beforePurge: () => navigate('/app/machines', { state: { removed: machine.name } }) })
        }
      />
    </div>
  )
}
