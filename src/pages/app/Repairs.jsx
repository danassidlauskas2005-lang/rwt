import { useMemo, useState } from 'react'
import { Download, Printer, Search } from 'lucide-react'
import { useData } from '../../data/store'
import { Card } from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import WhyNote from '../../components/app/WhyNote'
import { OUTCOMES } from '../../data/mock'
import { fmtDate } from '../../lib/format'

const OUTCOME_TONE = {
  fixed: 'bg-healthy-soft text-healthy-ink',
  temporary: 'bg-warning-soft text-warning-ink',
  followup: 'bg-critical-soft text-critical-ink',
}

export default function Repairs() {
  const { repairs, machineById } = useData()
  const [q, setQ] = useState('')
  const [outcome, setOutcome] = useState('all')

  const rows = useMemo(
    () =>
      repairs
        .map((r) => ({ ...r, machine: machineById(r.machineId)?.name ?? r.machineId }))
        .filter((r) => outcome === 'all' || r.outcome === outcome)
        .filter((r) => {
          const s = q.toLowerCase()
          return !s || [r.machine, r.engineer, r.rootCause, r.actions].some((x) => x?.toLowerCase().includes(s))
        }),
    [repairs, machineById, q, outcome],
  )

  const exportCsv = () => {
    const head = ['Date', 'Machine', 'Engineer', 'Root cause', 'Found', 'Actions', 'Parts', 'Minutes', 'Outcome']
    const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`
    const lines = rows.map((r) =>
      [fmtDate(r.completedAt), r.machine, r.engineer, r.rootCause, r.found, r.actions, r.parts, r.minutes, OUTCOMES[r.outcome]]
        .map(esc)
        .join(','),
    )
    const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement('a'), { href: url, download: 'rwt-repairs.csv' })
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Repair log</h1>
          <p className="mt-1 text-sm text-muted">Every repair and its root cause.</p>
        </div>
        <div className="no-print flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden /> Print / PDF
          </Button>
          <Button size="sm" onClick={exportCsv}>
            <Download className="size-4" aria-hidden /> Export CSV
          </Button>
        </div>
      </div>

      <WhyNote id="repairs" />
      <div className="no-print flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search repairs</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search machine, engineer, root cause…"
            className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
          />
        </label>
        <select
          value={outcome}
          onChange={(e) => setOutcome(e.target.value)}
          className="h-10 rounded-lg border border-line bg-surface px-3 text-sm"
          aria-label="Filter by outcome"
        >
          <option value="all">All outcomes</option>
          {Object.entries(OUTCOMES).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line bg-stone-50 text-xs uppercase tracking-wide text-muted">
              <tr>
                {['Date', 'Machine', 'Engineer', 'Root cause', 'Actions', 'Time', 'Outcome'].map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id} className="align-top hover:bg-stone-50">
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted">{fmtDate(r.completedAt)}</td>
                  <td className="px-4 py-3 font-medium">{r.machine}</td>
                  <td className="px-4 py-3">{r.engineer}</td>
                  <td className="px-4 py-3">{r.rootCause}</td>
                  <td className="max-w-xs px-4 py-3 text-stone-700">{r.actions}</td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums">{r.minutes} min</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${OUTCOME_TONE[r.outcome]}`}>
                      {OUTCOMES[r.outcome]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <p className="px-5 py-10 text-center text-sm text-muted">No repairs match.</p>}
      </Card>
    </div>
  )
}
