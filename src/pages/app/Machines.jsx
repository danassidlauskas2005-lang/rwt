import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Plus, Trash2, X } from 'lucide-react'
import { useData } from '../../data/store'
import MachineCard from '../../components/app/MachineCard'
import { STATUS } from '../../components/ui/Status'
import Button from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { SensorChoice, TokenReveal } from '../../components/app/SensorModules'

const FILTERS = ['all', 'critical', 'warning', 'repair', 'offline', 'healthy']
const EMPTY = { name: '', type: '', brand: '', model: '', location: '' }

// Brand + model is what the documentation scraper looks up later, so it is asked for up front
function AddMachineForm({ onDone }) {
  const { addMachine } = useData()
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  // null = "No sensor module"; otherwise { type, mountLocation, name }
  const [sensor, setSensor] = useState(null)
  const [token, setToken] = useState(null)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const onSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) return
    setBusy(true)
    const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]))
    const m = await addMachine({ ...clean, sensor })
    setBusy(false)
    if (m) {
      setForm(EMPTY)
      setSensor(null)
      if (m.sensorToken) setToken(m.sensorToken)
      else onDone()
    }
  }

  const label = 'block text-sm font-medium'
  const input =
    'mt-1.5 h-11 w-full rounded-lg border border-line bg-surface px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft'

  if (token) {
    return (
      <Card className="p-5">
        <TokenReveal token={token} onClose={onDone} />
      </Card>
    )
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="grid gap-4 p-5 sm:grid-cols-2">
        <div className="flex items-center justify-between sm:col-span-2">
          <h2 className="text-lg font-semibold">Add a machine</h2>
          <button type="button" onClick={onDone} aria-label="Close" className="grid size-10 place-items-center rounded-lg text-muted hover:bg-stone-100">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <label className={label}>
          Name *
          <input required value={form.name} onChange={set('name')} placeholder="Pump 3" className={input} />
        </label>
        <label className={label}>
          Type
          <input value={form.type} onChange={set('type')} placeholder="Centrifugal pump" className={input} />
        </label>
        <label className={label}>
          Brand
          <input value={form.brand} onChange={set('brand')} placeholder="Grundfos" className={input} />
        </label>
        <label className={label}>
          Model
          <input value={form.model} onChange={set('model')} placeholder="CR 10-4" className={input} />
        </label>
        <label className={`${label} sm:col-span-2`}>
          Location
          <input value={form.location} onChange={set('location')} placeholder="Plant A · Line 2" className={input} />
        </label>
        <p className="text-xs text-muted sm:col-span-2">Brand and model let Rwt find the manufacturer’s manual for this machine.</p>
        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-medium">Sensor module</legend>
          <div className="mt-2">
            <SensorChoice value={sensor} onChange={setSensor} />
          </div>
          {sensor && (
            <label className={`${label} mt-4`}>
              Where is it mounted?
              <input
                value={sensor.mountLocation}
                onChange={(e) => setSensor((x) => ({ ...x, mountLocation: e.target.value }))}
                placeholder="e.g. Motor housing, drive end bearing"
                className={input}
              />
            </label>
          )}
        </fieldset>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Add machine'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

export default function Machines() {
  const { machines, loading, loadError, loadDemo } = useData()
  const [filter, setFilter] = useState('all')
  const [adding, setAdding] = useState(false)
  // Set by the machine page after a removal. Kept in state, then cleared from the history entry,
  // so a refresh does not show the note again.
  const location = useLocation()
  const navigate = useNavigate()
  const [removed, setRemoved] = useState(location.state?.removed ?? null)
  useEffect(() => {
    if (location.state?.removed) navigate(location.pathname, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const shown = filter === 'all' ? machines : machines.filter((m) => m.status === filter)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Machines</h1>
          <p className="mt-1 text-sm text-muted">{loading ? 'Loading…' : `${machines.length} monitored`}</p>
        </div>
        {!adding && (
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden /> Add machine
          </Button>
        )}
      </div>

      {removed && (
        <div role="status" className="toast-in flex items-start gap-3 rounded-xl bg-surface p-4 shadow-card">
          <Trash2 className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">{removed}</span> was removed.
          </p>
          <button
            type="button"
            onClick={() => setRemoved(null)}
            aria-label="Dismiss"
            className="-m-2 grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}

      {loadError && (
        <p role="alert" className="rounded-lg bg-critical-soft px-3 py-2 text-sm text-critical-ink">
          Could not load machines: {loadError}
        </p>
      )}

      {adding && <AddMachineForm onDone={() => setAdding(false)} />}

      {machines.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {FILTERS.map((f) => {
            const n = f === 'all' ? machines.length : machines.filter((m) => m.status === f).length
            const on = filter === f
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={on}
                // `gap` is what separates the word from its count: a flex box drops a plain space
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border pl-3.5 pr-1.5 text-sm font-medium transition-colors md:min-h-9 ${
                  on ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-muted hover:text-ink'
                }`}
              >
                {f === 'all' ? 'All' : STATUS[f].label}
                <span
                  className={`inline-grid h-[22px] min-w-[22px] place-items-center rounded-full px-1.5 text-xs tabular-nums ${
                    on ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {n}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Keeps the heading order h1, h2, h3 for screen readers; the cards below are h3 */}
      <h2 className="sr-only">Machine list</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((m) => (
          <MachineCard key={m.id} machine={m} />
        ))}
      </div>
      {!loading && machines.length === 0 && !adding && (
        <div className="py-10 text-center">
          <p className="text-sm text-muted">No machines yet. Add your first one, or load the demo plant.</p>
          <Button variant="secondary" className="mt-4" onClick={loadDemo}>
            Load demo plant
          </Button>
        </div>
      )}
      {machines.length > 0 && !shown.length && <p className="py-10 text-center text-sm text-muted">No machines with this status.</p>}
    </div>
  )
}
