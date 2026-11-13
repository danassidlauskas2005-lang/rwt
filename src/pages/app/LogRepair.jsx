import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Camera, CheckCircle2 } from 'lucide-react'
import { useData } from '../../data/store'
import { Card } from '../../components/ui/Card'
import { StatusPill } from '../../components/ui/Status'
import Button from '../../components/ui/Button'
import WhyNote from '../../components/app/WhyNote'
import { OUTCOMES, ROOT_CAUSES } from '../../data/mock'
import { alertMessage, timeAgo } from '../../lib/format'

// Mobile-first repair report. Goal: done in under a minute (DESIGN.md §6).
// The four most common causes are always visible; the rest sit behind "More".
const QUICK_CAUSES = ['Bearing wear', 'Misalignment', 'Lubrication', 'Sensor / false alarm']
const MORE_CAUSES = ROOT_CAUSES.filter((c) => !QUICK_CAUSES.includes(c))
const TIME_CHIPS = [15, 30, 60]
const chipLabel = (m) => (m < 60 ? `${m} min` : `${m / 60} h`)

export default function LogRepair() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { alertById, machineById, repairs, logRepair, loading } = useData()
  const alert = alertById(id)
  const machine = alert && machineById(alert.machineId)

  const [form, setForm] = useState({
    found: '',
    rootCause: '',
    rootCauseOther: '',
    actions: '',
    parts: '',
    minutes: 30,
    outcome: 'fixed',
    photos: [],
    aiHelpful: null,
  })
  const [showMore, setShowMore] = useState(false)
  const [customTime, setCustomTime] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }))

  if ((!alert || !machine) && loading) return <p className="py-20 text-center text-sm text-muted">Loading…</p>
  if (!alert || !machine) {
    return (
      <div className="py-20 text-center">
        <p className="font-semibold">Alert not found.</p>
        <Button to="/app/alerts" variant="secondary" className="mt-4">Back to alerts</Button>
      </div>
    )
  }

  // What was done here last time: the engineer should not have to remember it
  const lastRepair = repairs
    .filter((r) => r.machineId === machine.id)
    .sort((a, b) => b.completedAt - a.completedAt)[0]

  const causeOk = form.rootCause && (form.rootCause !== 'Other' || form.rootCauseOther.trim())
  const actionsOk = form.actions.trim()
  const minutesOk = Number(form.minutes) > 0
  const canSubmit = causeOk && actionsOk && minutesOk

  const missing = []
  if (!causeOk) missing.push('a root cause')
  if (!actionsOk) missing.push('what you did')
  if (!minutesOk) missing.push('the time spent')

  const moreOpen = showMore || MORE_CAUSES.includes(form.rootCause)
  const causes = moreOpen ? [...QUICK_CAUSES, ...MORE_CAUSES] : QUICK_CAUSES

  const onSubmit = (e) => {
    e.preventDefault()
    if (!canSubmit) return
    const rootCause = form.rootCause === 'Other' ? form.rootCauseOther.trim() : form.rootCause
    const minutes = Number(form.minutes)
    logRepair(alert.id, {
      found: form.found.trim(),
      rootCause,
      actions: form.actions.trim(),
      parts: form.parts.trim(),
      minutes,
      outcome: form.outcome,
      photos: form.photos.map((f) => f.name),
      aiHelpful: form.aiHelpful,
    })
    // The machine page opens with a confirmation instead of landing there silently
    navigate(`/app/machines/${machine.id}`, { state: { repaired: { rootCause, minutes, outcome: form.outcome } } })
  }

  const label = 'block text-sm font-semibold'
  const input =
    'mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft'
  // 44px tall: these are the thumb targets of the whole app
  const chip = (on) =>
    `inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors ${
      on ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-ink hover:border-stone-300'
    }`

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link to={`/app/machines/${machine.id}`} className="-my-2.5 inline-flex items-center gap-1 py-2.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> {machine.name}
      </Link>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Log repair</h1>
        <Card className="mt-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={alert.severity} />
            <span className="text-xs text-muted">{timeAgo(alert.createdAt)}</span>
          </div>
          <p className="mt-1.5 text-sm">{alertMessage(alert, machine)}</p>
          <p className="mt-3 border-t border-line pt-3 text-xs text-muted">
            {lastRepair ? (
              <>
                Last repair here: <span className="font-medium text-ink">{lastRepair.rootCause}</span> · {timeAgo(lastRepair.completedAt)}
              </>
            ) : (
              'No repairs logged for this machine yet.'
            )}
          </p>
        </Card>
      </div>

      <form onSubmit={onSubmit} className="space-y-6">
        <label className={label}>
          What did you find?
          <textarea rows={3} value={form.found} onChange={set('found')} placeholder="e.g. Outer bearing race pitted, grease dry" className={input} />
        </label>

        <fieldset>
          <legend className={label}>
            Root cause <span className="text-critical-ink">*</span>
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {causes.map((rc) => (
              <button key={rc} type="button" className={chip(form.rootCause === rc)} aria-pressed={form.rootCause === rc} onClick={() => set('rootCause')(rc)}>
                {rc}
              </button>
            ))}
            {!MORE_CAUSES.includes(form.rootCause) && (
              <button
                type="button"
                className={`${chip(false)} border-dashed text-brand`}
                aria-expanded={moreOpen}
                onClick={() => setShowMore((v) => !v)}
              >
                {moreOpen ? 'Fewer' : `More (${MORE_CAUSES.length})`}
              </button>
            )}
          </div>
          <WhyNote id="rootCause" method="repair" className="mt-3" />
          {form.rootCause === 'Other' && (
            <input value={form.rootCauseOther} onChange={set('rootCauseOther')} placeholder="Describe the root cause" className={input} />
          )}
        </fieldset>

        <label className={label}>
          What did you do? <span className="text-critical-ink">*</span>
          <textarea rows={3} value={form.actions} onChange={set('actions')} placeholder="e.g. Replaced bearing, realigned coupling" className={input} />
        </label>

        <label className={label}>
          Parts replaced
          <input value={form.parts} onChange={set('parts')} placeholder="Part name or number (optional)" className={input} />
        </label>

        <fieldset>
          <legend className={label}>Time spent</legend>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {TIME_CHIPS.map((m) => (
              <button
                key={m}
                type="button"
                className={chip(!customTime && Number(form.minutes) === m)}
                aria-pressed={!customTime && Number(form.minutes) === m}
                onClick={() => {
                  setCustomTime(false)
                  set('minutes')(m)
                }}
              >
                {chipLabel(m)}
              </button>
            ))}
            <button
              type="button"
              className={chip(customTime)}
              aria-pressed={customTime}
              onClick={() => {
                setCustomTime(true)
                set('minutes')('')
              }}
            >
              Other
            </button>
            {customTime && (
              <label className="flex items-center gap-2 text-sm text-muted">
                <span className="sr-only">Minutes</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  autoFocus
                  value={form.minutes}
                  onChange={set('minutes')}
                  className="h-11 w-24 rounded-lg border border-line bg-surface px-3 text-base tabular-nums text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
                />
                min
              </label>
            )}
          </div>
        </fieldset>

        <fieldset>
          <legend className={label}>Photos</legend>
          <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-dashed border-stone-300 bg-surface px-4 py-4 text-sm text-muted hover:border-brand">
            <Camera className="size-5" aria-hidden />
            {form.photos.length ? `${form.photos.length} photo(s) added` : 'Take or add photos (optional)'}
            <input type="file" accept="image/*" capture="environment" multiple className="sr-only" onChange={(e) => set('photos')([...e.target.files])} />
          </label>
        </fieldset>

        <fieldset>
          <legend className={label}>Outcome</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {Object.entries(OUTCOMES).map(([k, v]) => (
              <button key={k} type="button" className={`${chip(form.outcome === k)} justify-center rounded-lg px-2`} aria-pressed={form.outcome === k} onClick={() => set('outcome')(k)}>
                {v}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={label}>Did the AI assistant's advice help?</legend>
          <p className="mt-0.5 text-xs text-muted">The AI uses this next time this machine has a similar fault.</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[
              [true, 'Yes'],
              [false, 'No'],
              [null, "Didn't use it"],
            ].map(([v, l]) => (
              <button key={l} type="button" className={`${chip(form.aiHelpful === v)} justify-center rounded-lg px-2`} aria-pressed={form.aiHelpful === v} onClick={() => set('aiHelpful')(v)}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>

        <Button type="submit" size="lg" className="w-full" disabled={!canSubmit}>
          <CheckCircle2 className="size-5" aria-hidden /> Mark resolved
        </Button>
        {!canSubmit && <p className="-mt-3 text-center text-xs text-muted">Still needed: {missing.join(', ')}.</p>}
      </form>
    </div>
  )
}
