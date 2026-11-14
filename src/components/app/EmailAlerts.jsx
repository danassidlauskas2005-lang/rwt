import { useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock, Mail, MailX } from 'lucide-react'
import { useData } from '../../data/store'
import { useAuth } from '../../data/auth'
import { Card, CardHeader } from '../ui/Card'
import { fmtDate, fmtTime, timeAgo } from '../../lib/format'

const STATUS_UI = {
  sent: { label: 'Sent', Icon: CheckCircle2, cls: 'text-healthy-ink' },
  pending: { label: 'Sending…', Icon: Clock, cls: 'text-muted' },
  failed: { label: 'Not sent', Icon: AlertTriangle, cls: 'text-critical-ink' },
}

/**
 * Email alerts (proof of concept, grain silo only). When on, the database e-mails the owner once when a
 * sensor alert opens (warning) and once more if it turns critical. Rendered only when canEmailAlerts().
 */
export default function EmailAlerts({ machine }) {
  const { setEmailAlerts } = useData()
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const on = machine.emailAlerts
  const emails = (machine.alertEmails ?? []).slice(0, 5)

  const toggle = async () => {
    setBusy(true)
    await setEmailAlerts(machine.id, !on)
    setBusy(false)
  }

  return (
    <Card>
      <CardHeader
        title="Email alerts"
        subtitle="Proof of concept: grain silo only. One email when a reading goes out of range, one more if it turns critical."
        action={
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Email alerts"
            disabled={busy}
            onClick={toggle}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60 ${
              on ? 'bg-brand' : 'bg-stone-300'
            }`}
          >
            <span
              aria-hidden
              className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-6' : 'translate-x-1'}`}
            />
          </button>
        }
      />
      <div className="space-y-4 p-5">
        <p className="flex items-center gap-2 text-sm">
          {on ? <Mail className="size-4 text-brand" aria-hidden /> : <MailX className="size-4 text-muted" aria-hidden />}
          {on ? (
            <span>
              Sending to <span className="font-medium">{user?.email}</span>
            </span>
          ) : (
            <span className="text-muted">Off. Alerts still show here in the app.</span>
          )}
        </p>
        {emails.length > 0 ? (
          <ul className="divide-y divide-line">
            {emails.map((e) => {
              const st = STATUS_UI[e.status] ?? STATUS_UI.pending
              const t = new Date(e.sent_at ?? e.created_at).getTime()
              return (
                <li key={e.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{e.severity === 'critical' ? 'Critical alert' : 'Warning alert'}</p>
                    <p className="text-xs text-muted">
                      {fmtDate(t)} {fmtTime(t)} · {timeAgo(t)}
                    </p>
                    {e.status === 'failed' && e.error && <p className="mt-0.5 text-xs text-critical-ink">{e.error}</p>}
                  </div>
                  <span className={`inline-flex items-center gap-1 text-xs font-medium ${st.cls}`}>
                    <st.Icon className="size-3.5" aria-hidden /> {st.label}
                  </span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">No alert emails yet.</p>
        )}
      </div>
    </Card>
  )
}
