import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { AlertOctagon, AlertTriangle, CheckCircle2, Cpu, FlaskConical, Wrench } from 'lucide-react'
import { useData } from '../../data/store'
import { Card, CardHeader, EmptyState, KpiCard } from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import AlertRow from '../../components/app/AlertRow'
import MachineCard from '../../components/app/MachineCard'
import PartsOverview from '../../components/app/PartsOverview'
import WhyNote from '../../components/app/WhyNote'
import { OUTCOMES } from '../../data/mock'
import { timeAgo } from '../../lib/format'

const ORDER = { critical: 0, repair: 1, warning: 2, offline: 3, healthy: 4 }

export default function Dashboard() {
  const { machines, alerts, repairs, machineById, simulateFault, loading, loadDemo } = useData()

  const count = (s) => machines.filter((m) => m.status === s).length
  const active = alerts
    .filter((a) => a.state !== 'resolved')
    .sort((a, b) => (a.severity === b.severity ? b.createdAt - a.createdAt : a.severity === 'critical' ? -1 : 1))
  const sorted = [...machines].sort((a, b) => ORDER[a.status] - ORDER[b.status])

  // The product thesis in one card: which root causes keep coming back (last 30 days)
  const topCauses = useMemo(() => {
    const since = Date.now() - 30 * 24 * 3600 * 1000
    const tally = {}
    repairs.filter((r) => r.completedAt >= since).forEach((r) => (tally[r.rootCause] = (tally[r.rootCause] ?? 0) + 1))
    return Object.entries(tally)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
  }, [repairs])

  if (!loading && machines.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Dashboard</h1>
        <Card>
          <EmptyState Icon={Cpu} title="No machines yet.">
            <span className="mt-4 flex flex-wrap justify-center gap-2">
              <Button to="/app/machines">Add a machine</Button>
              <Button variant="secondary" onClick={loadDemo}>
                Load demo plant
              </Button>
            </span>
          </EmptyState>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Dashboard</h1>
          <p className="mt-1 text-sm text-muted">Last 24 hours</p>
        </div>
        <Button variant="secondary" size="sm" onClick={simulateFault} title="Demo only: pushes a fault reading">
          <FlaskConical className="size-4" aria-hidden /> Simulate fault
        </Button>
      </div>

      <WhyNote id="kpis" method="design" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiCard label="Machines" value={machines.length} Icon={Cpu} />
        <KpiCard label="Healthy" value={count('healthy')} Icon={CheckCircle2} tone="healthy" />
        <KpiCard label="Warnings" value={count('warning')} Icon={AlertTriangle} tone="warning" />
        <KpiCard label="Critical" value={count('critical')} Icon={AlertOctagon} tone="critical" />
        <div className="col-span-2 lg:col-span-1">
          <KpiCard label="Open repairs" value={count('repair')} Icon={Wrench} tone="repair" />
        </div>
      </div>

      {/* Every part with a sensor, quiet ones too: what each is doing and how far it has moved in 24 h */}
      <PartsOverview machines={sorted} repairs={repairs} />

      <WhyNote id="alerts" method="alerting" />
      <Card>
        <CardHeader
          title="Active alerts"
          subtitle={active.length ? `${active.length} need attention` : undefined}
          action={
            <Link to="/app/alerts" className="-my-3 inline-block py-3 text-sm font-medium text-brand hover:underline">
              View all
            </Link>
          }
        />
        {active.length ? (
          <ul className="divide-y divide-line">
            {active.map((a) => (
              <AlertRow key={a.id} alert={a} />
            ))}
          </ul>
        ) : (
          <EmptyState Icon={CheckCircle2} title={`All ${machines.length} machines running normally.`} />
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Machines</h2>
            <Link to="/app/machines" className="-my-3 inline-block py-3 text-sm font-medium text-brand hover:underline">
              View all
            </Link>
          </div>
          <WhyNote id="machines" className="mb-3" />
          <div className="grid gap-4 sm:grid-cols-2">
            {sorted.slice(0, 6).map((m) => (
              <MachineCard key={m.id} machine={m} />
            ))}
          </div>
        </section>

        <div className="space-y-6 self-start">
          <div>
            <WhyNote id="rootCauses" className="mb-3" />
            <Card>
              <CardHeader title="Top root causes" subtitle="Last 30 days" />
              {topCauses.length ? (
                <ul className="space-y-3.5 px-5 py-4">
                  {topCauses.map(([cause, n]) => (
                    <li key={cause}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-medium">{cause}</span>
                        <span className="tabular-nums text-muted">
                          {n} {n === 1 ? 'repair' : 'repairs'}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 rounded-full bg-brand-soft" aria-hidden>
                        <div className="h-full rounded-full bg-brand" style={{ width: `${(n / topCauses[0][1]) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-6 text-sm text-muted">Root causes show up here after the first repair is logged.</p>
              )}
            </Card>
          </div>

        <Card>
          <CardHeader
            title="Recent repairs"
            action={
              <Link to="/app/repairs" className="-my-3 inline-block py-3 text-sm font-medium text-brand hover:underline">
                View all
              </Link>
            }
          />
          <ul className="divide-y divide-line">
            {repairs.slice(0, 5).map((r) => (
              <li key={r.id} className="px-5 py-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{machineById(r.machineId)?.name}</span>
                  <span className="text-xs text-muted">{timeAgo(r.completedAt)}</span>
                </div>
                <p className="mt-0.5 text-sm text-stone-700">
                  <span className="font-medium">Root cause:</span> {r.rootCause}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {r.engineer} · {OUTCOMES[r.outcome]}
                </p>
              </li>
            ))}
          </ul>
        </Card>
        </div>
      </div>
    </div>
  )
}
