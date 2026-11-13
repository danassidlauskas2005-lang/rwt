import { useEffect, useId, useRef, useState } from 'react'
import Button from '../ui/Button'

// "3 alerts", "1 sensor module", or nothing when there are none
const part = (n, one, many) => (n ? `${n} ${n === 1 ? one : many}` : null)

/**
 * "Type the name to confirm" dialog for deleting a machine.
 *
 * Uses the native <dialog> element, so the browser handles the focus trap, Escape and the dimmed
 * backdrop. Clicking the backdrop does nothing on purpose: a destructive question should only close
 * through Cancel or Escape. The red button stays disabled until the typed name matches (ignoring
 * capitals and stray spaces).
 *
 * @param open       whether the dialog is showing
 * @param machine    { name }
 * @param counts     { alerts, repairs, sensorModules } recorded for this machine
 * @param onClose    called when the dialog closes by any route (Cancel, Escape)
 * @param onConfirm  async; resolves { ok: true } or { ok: false, message }
 */
export default function RemoveMachineDialog({ open, machine, counts, onClose, onConfirm }) {
  const dialog = useRef(null)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const titleId = useId()
  const errorId = useId()

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) {
      setTyped('')
      setError('')
      setBusy(false)
      d.showModal()
    }
    if (!open && d.open) d.close()
  }, [open])

  const items = [
    part(counts.alerts, 'alert', 'alerts'),
    part(counts.repairs, 'repair report', 'repair reports'),
    part(counts.sensorModules, 'sensor module', 'sensor modules'),
  ].filter(Boolean)
  const match = typed.trim().toLowerCase() === machine.name.trim().toLowerCase()

  const submit = async (e) => {
    e.preventDefault()
    if (!match || busy) return
    setBusy(true)
    setError('')
    const res = await onConfirm()
    // On success the page has already moved on; only a failure comes back here
    if (!res.ok) {
      setBusy(false)
      setError(res.message)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      // Escape must not close it while a delete is in flight
      onCancel={(e) => busy && e.preventDefault()}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-2xl border-0 bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/50"
    >
      <form onSubmit={submit} noValidate className="space-y-4 p-5">
        <h2 id={titleId} className="text-balance text-lg font-semibold">
          Remove {machine.name}?
        </h2>
        <div className="space-y-2 text-sm text-stone-700">
          <p>This permanently removes the machine{items.length ? ' and everything recorded for it:' : '.'}</p>
          {items.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-ink">
              {items.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          <p className="font-semibold text-ink">This cannot be undone.</p>
        </div>
        <label className="block text-sm font-medium">
          Type <span className="font-semibold">{machine.name}</span> to confirm
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-describedby={error ? errorId : undefined}
            className="mt-1.5 h-11 w-full rounded-lg border border-line bg-surface px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
          />
        </label>
        {error && (
          <p id={errorId} role="alert" className="rounded-lg bg-critical-soft px-3 py-2 text-sm text-critical-ink">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => dialog.current?.close()}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={!match || busy}>
            {busy ? 'Removing…' : 'Remove machine'}
          </Button>
        </div>
      </form>
    </dialog>
  )
}
