import { useState } from 'react'
import { Check, Copy, Cpu, MapPin, Plus, Smartphone, Trash2, X } from 'lucide-react'
import { SENSOR_OFFLINE_MS, isSimulated, useData, useNow } from '../../data/store'
import { Card, CardHeader } from '../ui/Card'
import Button from '../ui/Button'
import { timeAgo } from '../../lib/format'

const INGEST_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ingest-sensor`
const TYPE_LABEL = { esp32: 'ESP32 module', phone: 'Phone sensors', simulated: 'Simulated (sample data)', manual: 'Manual', other: 'Other' }

/** "No sensor module" / "Add ESP32" / "Add phone" picker, used in Add machine and on the machine page */
export function SensorChoice({ value, onChange }) {
  const opts = [
    { k: null, label: 'No sensor module', Icon: X },
    { k: 'esp32', label: 'ESP32 module', Icon: Cpu },
    { k: 'phone', label: 'Phone sensors', Icon: Smartphone },
  ]
  return (
    <div className="flex flex-wrap gap-2">
      {opts.map(({ k, label, Icon }) => {
        const on = (value?.type ?? null) === k
        return (
          <button
            key={label}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(k ? { type: k, mountLocation: value?.mountLocation ?? '', name: value?.name ?? '' } : null)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
              on ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-ink hover:border-stone-300'
            }`}
          >
            <Icon className="size-4" aria-hidden /> {label}
          </button>
        )
      })}
    </div>
  )
}

/** Token is shown once, right after the module is created */
export function TokenReveal({ token, onClose }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(token)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div role="status" className="space-y-3 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm text-warning-ink">
      <p className="font-semibold">Copy this sensor token now. It is shown only once.</p>
      <div className="flex gap-2">
        <code className="min-w-0 flex-1 truncate rounded-lg bg-surface px-3 py-2.5 font-mono text-xs text-ink">{token}</code>
        <Button size="sm" variant="secondary" onClick={copy}>
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <div className="text-xs text-ink">
        <p className="font-medium">The module sends readings like this:</p>
        <pre className="mt-1 overflow-x-auto rounded-lg bg-surface p-3 font-mono text-[11px] leading-relaxed">{`POST ${INGEST_URL}
x-node-token: <token>
Content-Type: application/json

{"temp_c": 61.2, "vib_rms": 2.4, "vib_peak": 6.1}`}</pre>
      </div>
      {onClose && (
        <Button size="sm" variant="secondary" onClick={onClose}>
          I saved the token
        </Button>
      )}
    </div>
  )
}

function AddModuleForm({ machine, onDone }) {
  const { addSensorModule } = useData()
  const [choice, setChoice] = useState({ type: 'esp32', mountLocation: '', name: '' })
  const [busy, setBusy] = useState(false)
  const [token, setToken] = useState(null)
  const input =
    'mt-1.5 h-11 w-full rounded-lg border border-line bg-surface px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft'

  if (token) return <TokenReveal token={token} onClose={() => onDone()} />

  const submit = async (e) => {
    e.preventDefault()
    if (!choice) return onDone()
    setBusy(true)
    const res = await addSensorModule(machine.id, choice)
    setBusy(false)
    if (res) setToken(res.token)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <SensorChoice value={choice} onChange={setChoice} />
      {choice && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Where is it mounted?
            <input
              value={choice.mountLocation}
              onChange={(e) => setChoice((c) => ({ ...c, mountLocation: e.target.value }))}
              placeholder="e.g. Motor housing, drive end bearing"
              className={input}
            />
          </label>
          <label className="block text-sm font-medium">
            Name (optional)
            <input
              value={choice.name}
              onChange={(e) => setChoice((c) => ({ ...c, name: e.target.value }))}
              placeholder={choice.type === 'phone' ? 'Phone sensors' : 'ESP32 module'}
              className={input}
            />
          </label>
        </div>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : choice ? 'Add sensor module' : 'Keep without sensor'}
        </Button>
        <Button variant="ghost" onClick={() => onDone()}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

/** Machine page card: which modules are attached and where, or "No sensor module" */
export default function SensorModules({ machine }) {
  const { removeSensorModule } = useData()
  const [adding, setAdding] = useState(false)
  const nodes = machine.sensorNodes ?? []
  const now = useNow(30000)

  return (
    <Card>
      <CardHeader
        title="Sensor modules"
        subtitle={
          machine.sensorMode === 'none'
            ? 'No sensor module. Rwt works without one: report problems by hand and the AI still helps.'
            : machine.sensorMode === 'waiting'
              ? 'Waiting for the first reading from the module.'
              : machine.sensorMode === 'simulated'
                ? 'Demo machine: charts show sample data.'
                : 'Live readings from the last 24 hours.'
        }
        action={
          !adding && (
            <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
              <Plus className="size-4" aria-hidden /> Add module
            </Button>
          )
        }
      />
      <div className="space-y-4 p-5">
        {adding && <AddModuleForm machine={machine} onDone={() => setAdding(false)} />}
        {nodes.length > 0 ? (
          <ul className="divide-y divide-line">
            {nodes.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                    {n.source_type === 'phone' ? <Smartphone className="size-4" aria-hidden /> : <Cpu className="size-4" aria-hidden />}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium">{n.name || TYPE_LABEL[n.source_type]}</p>
                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                      <span>{isSimulated(n) ? TYPE_LABEL.simulated : (TYPE_LABEL[n.source_type] ?? n.source_type)}</span>
                      {n.mount_location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" aria-hidden /> {n.mount_location}
                        </span>
                      )}
                      {!isSimulated(n) && <span>Last reading {n.last_seen ? timeAgo(new Date(n.last_seen).getTime()) : 'never'}</span>}
                      {!isSimulated(n) && n.last_seen && now - new Date(n.last_seen).getTime() > SENSOR_OFFLINE_MS && (
                        <span className="font-medium text-offline-ink">Offline</span>
                      )}
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => removeSensorModule(machine.id, n.id)} aria-label={`Remove ${n.name}`}>
                  <Trash2 className="size-4" aria-hidden /> Remove
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          !adding && <p className="text-sm text-muted">No sensor module added.</p>
        )}
      </div>
    </Card>
  )
}
