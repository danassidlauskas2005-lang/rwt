import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookOpen } from 'lucide-react'
import { EmptyState } from '../../components/ui/Card'
import { StatusPill } from '../../components/ui/Status'
import Button from '../../components/ui/Button'
import AiAssistant from '../../components/app/AiAssistant'
import { useData } from '../../data/store'
import { alertMessage, timeAgo } from '../../lib/format'

// "Repair guide AI": help with what to do next, one open alert at a time.
// Pick an alert on the left (above on phones). The guide for it is the AI repair assistant: likely
// causes, repair steps and parts. Once the steps are done, "Log repair" sends you to the repair log
// form for the same alert. The repair log itself stays a record of what was done.
export default function RepairGuide() {
  const { alerts, machineById, loading, assign } = useData()
  const [params, setParams] = useSearchParams()

  // Open alerts whose machine still exists: worst first, then newest
  const open = useMemo(
    () =>
      alerts
        .filter((a) => a.state !== 'resolved' && machineById(a.machineId))
        .sort((a, b) => (a.severity === b.severity ? b.createdAt - a.createdAt : a.severity === 'critical' ? -1 : 1)),
    [alerts, machineById],
  )

  const chosen = open.find((a) => a.id === params.get('alert')) ?? open[0]
  const machine = chosen ? machineById(chosen.machineId) : null
  const pick = (id) => setParams({ alert: id }, { replace: true })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">Repair guide AI</h1>
        <p className="mt-1 text-sm text-muted">What to do next: likely causes, steps and parts for an open alert.</p>
      </div>

      {loading && !open.length ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : !chosen ? (
        <EmptyState Icon={BookOpen} title="Nothing to fix right now">
          The guide works on open alerts. When a machine raises one, it will be listed here with steps to follow.
          <span className="mt-4 block">
            <Button to="/app/machines" variant="secondary">
              See all machines
            </Button>
          </span>
        </EmptyState>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[18rem_1fr]">
          <section aria-labelledby="guide-alerts">
            <h2 id="guide-alerts" className="mb-2 text-sm font-semibold text-muted">
              Open alerts ({open.length})
            </h2>
            <ul className="space-y-2">
              {open.map((a) => {
                const m = machineById(a.machineId)
                const on = a.id === chosen.id
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => pick(a.id)}
                      aria-pressed={on}
                      className={`flex min-h-11 w-full flex-col items-start gap-1.5 rounded-xl p-3 text-left transition-[box-shadow,background-color] ${
                        on ? 'bg-brand-soft shadow-[0_0_0_2px_var(--color-brand)]' : 'bg-surface shadow-card hover:shadow-card-hover'
                      }`}
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <span className="truncate font-semibold">{m.name}</span>
                        <StatusPill status={a.severity} />
                      </span>
                      <span className="text-xs text-muted">{timeAgo(a.createdAt)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          <section aria-labelledby="guide-for" className="min-w-0 space-y-4">
            <div className="rounded-xl bg-surface p-4 shadow-card sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 id="guide-for" className="text-lg font-semibold">
                    <Link to={`/app/machines/${machine.id}`} className="hover:text-brand hover:underline underline-offset-4">
                      {machine.name}
                    </Link>
                  </h2>
                  <p className="mt-1 text-pretty text-sm text-stone-700">{alertMessage(chosen, machine)}</p>
                </div>
                <StatusPill status={chosen.severity} />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {chosen.state === 'assigned' ? (
                  <Button to={`/app/alerts/${chosen.id}/repair`}>Log repair</Button>
                ) : (
                  <Button onClick={() => assign(chosen.id)}>Assign to me</Button>
                )}
                <span className="text-xs text-muted">
                  {chosen.state === 'assigned'
                    ? `Assigned${chosen.assignee ? ` to ${chosen.assignee}` : ''}. Log it when the steps are done.`
                    : 'Assign it to yourself, follow the steps, then log the repair.'}
                </span>
              </div>
            </div>

            <AiAssistant key={chosen.id} alert={chosen} machine={machine} />
          </section>
        </div>
      )}
    </div>
  )
}
