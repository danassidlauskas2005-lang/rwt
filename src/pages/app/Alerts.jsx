import { CheckCircle2 } from 'lucide-react'
import { useData } from '../../data/store'
import { Card, CardHeader, EmptyState } from '../../components/ui/Card'
import AlertRow from '../../components/app/AlertRow'

export default function Alerts() {
  const { alerts, machines } = useData()
  const active = alerts.filter((a) => a.state !== 'resolved')
  const resolved = alerts.filter((a) => a.state === 'resolved')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Alerts</h1>
        <p className="mt-1 text-sm text-muted">Acknowledge, assign, then log the repair.</p>
      </div>

      <Card>
        <CardHeader title="Active" subtitle={`${active.length} open`} />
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

      {resolved.length > 0 && (
        <Card>
          <CardHeader title="Resolved this session" />
          <ul className="divide-y divide-line">
            {resolved.map((a) => (
              <AlertRow key={a.id} alert={a} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
