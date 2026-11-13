import { useState } from 'react'
import { useData } from '../../data/store'
import MachineCard from '../../components/app/MachineCard'
import { STATUS } from '../../components/ui/Status'

const FILTERS = ['all', 'critical', 'warning', 'repair', 'offline', 'healthy']

export default function Machines() {
  const { machines } = useData()
  const [filter, setFilter] = useState('all')
  const shown = filter === 'all' ? machines : machines.filter((m) => m.status === filter)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Machines</h1>
        <p className="mt-1 text-sm text-muted">{machines.length} monitored</p>
      </div>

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
              className={`inline-flex min-h-11 items-center rounded-full border px-3.5 text-sm font-medium transition-colors md:min-h-9 ${
                on ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              {f === 'all' ? 'All' : STATUS[f].label} <span className="tabular-nums opacity-70">{n}</span>
            </button>
          )
        })}
      </div>

      {/* Keeps the heading order h1, h2, h3 for screen readers; the cards below are h3 */}
      <h2 className="sr-only">Machine list</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((m) => (
          <MachineCard key={m.id} machine={m} />
        ))}
      </div>
      {!shown.length && <p className="py-10 text-center text-sm text-muted">No machines with this status.</p>}
    </div>
  )
}
