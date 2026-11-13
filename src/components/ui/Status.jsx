import { AlertOctagon, AlertTriangle, CheckCircle2, WifiOff, Wrench } from 'lucide-react'

// Status is always colour + icon + label (DESIGN.md §3)
export const STATUS = {
  healthy: { label: 'Healthy', Icon: CheckCircle2, pill: 'bg-healthy-soft text-healthy-ink', dot: 'bg-healthy', ink: 'text-healthy-ink', stroke: '#10b981' },
  warning: { label: 'Warning', Icon: AlertTriangle, pill: 'bg-warning-soft text-warning-ink', dot: 'bg-warning', ink: 'text-warning-ink', stroke: '#f59e0b' },
  critical: { label: 'Critical', Icon: AlertOctagon, pill: 'bg-critical-soft text-critical-ink', dot: 'bg-critical', ink: 'text-critical-ink', stroke: '#dc2626' },
  repair: { label: 'In repair', Icon: Wrench, pill: 'bg-repair-soft text-repair-ink', dot: 'bg-repair', ink: 'text-repair-ink', stroke: '#2563eb' },
  offline: { label: 'Offline', Icon: WifiOff, pill: 'bg-offline-soft text-offline-ink', dot: 'bg-offline', ink: 'text-offline-ink', stroke: '#a8a29e' },
}

export function StatusPill({ status, label, className = '' }) {
  const s = STATUS[status] ?? STATUS.offline
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${s.pill} ${className}`}>
      <s.Icon className="size-3.5" aria-hidden />
      {label ?? s.label}
    </span>
  )
}

export function StatusDot({ status, className = '' }) {
  const s = STATUS[status] ?? STATUS.offline
  return (
    <span className={`relative inline-flex size-2.5 ${className}`} aria-label={s.label}>
      {status === 'critical' && (
        <span className={`absolute inline-flex size-full rounded-full opacity-60 motion-safe:animate-ping ${s.dot}`} />
      )}
      <span className={`relative inline-flex size-2.5 rounded-full ${s.dot}`} />
    </span>
  )
}
