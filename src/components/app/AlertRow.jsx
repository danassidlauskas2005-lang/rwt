import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { StatusDot, StatusPill } from '../ui/Status'
import Button from '../ui/Button'
import { useData } from '../../data/store'
import { alertMessage, timeAgo } from '../../lib/format'

const STATE_LABEL = {
  open: 'New',
  acknowledged: 'Acknowledged',
  assigned: 'Assigned',
  resolved: 'Resolved',
}

// Secondary actions: quiet text, still a 44px target on phones
function QuietAction({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-11 items-center rounded-lg px-2.5 text-sm font-medium text-brand underline-offset-4 transition-[color,background-color,scale] hover:bg-brand-soft hover:underline active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand md:h-10"
    >
      {children}
    </button>
  )
}

export default function AlertRow({ alert }) {
  const { machineById, acknowledge, assign, unassign, falseAlarm } = useData()
  const machine = machineById(alert.machineId)
  const resolved = alert.state === 'resolved'
  const resolvedLabel = alert.falseAlarm ? 'False alarm' : 'Resolved'

  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <StatusDot status={resolved ? 'healthy' : alert.severity} className="mt-1.5 shrink-0" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={resolved ? 'healthy' : alert.severity} label={resolved ? resolvedLabel : undefined} />
            <Link to={`/app/machines/${alert.machineId}`} className="-my-2.5 inline-block py-2.5 font-semibold hover:text-brand">
              {machine?.name}
            </Link>
            <span className="text-xs text-muted">
              {timeAgo(alert.createdAt)} · {resolved ? resolvedLabel : STATE_LABEL[alert.state]}
              {alert.assignee && alert.state === 'assigned' ? ` to ${alert.assignee}` : ''}
            </span>
          </div>
          <p className="mt-1 text-pretty text-sm text-stone-700">{alertMessage(alert, machine)}</p>
        </div>
      </div>

      {/* One main action per state, the rest are quiet links */}
      {!resolved && (
        <div className="flex shrink-0 flex-wrap items-center gap-x-1 gap-y-1 sm:justify-end">
          {(alert.state === 'open' || alert.state === 'acknowledged') && (
            <>
              <Button size="sm" onClick={() => assign(alert.id)}>
                Assign to me
              </Button>
              {alert.state === 'open' && <QuietAction onClick={() => acknowledge(alert.id)}>Acknowledge</QuietAction>}
              <QuietAction onClick={() => falseAlarm(alert.id)}>False alarm</QuietAction>
            </>
          )}
          {alert.state === 'assigned' && (
            <>
              <Button size="sm" to={`/app/alerts/${alert.id}/repair`}>
                Log repair
              </Button>
              <QuietAction onClick={() => unassign(alert.id)}>Unassign</QuietAction>
            </>
          )}
          <Link
            to={`/app/machines/${alert.machineId}?alert=${alert.id}`}
            className="inline-flex h-11 items-center gap-1 rounded-lg px-2.5 text-sm font-medium text-brand underline-offset-4 transition-[color,background-color] hover:bg-brand-soft hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand md:h-10"
          >
            <Sparkles className="size-4" aria-hidden /> Ask AI
          </Link>
        </div>
      )}
    </li>
  )
}
