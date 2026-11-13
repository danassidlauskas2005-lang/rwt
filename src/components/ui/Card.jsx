export function Card({ className = '', children, ...props }) {
  return (
    <div className={`rounded-xl bg-surface shadow-card ${className}`} {...props}>
      {children}
    </div>
  )
}

export function CardHeader({ title, subtitle, action }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
      <div>
        <h2 className="text-balance text-lg font-semibold">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function KpiCard({ label, value, Icon, tone }) {
  const tones = {
    healthy: 'text-healthy-ink bg-healthy-soft',
    warning: 'text-warning-ink bg-warning-soft',
    critical: 'text-critical-ink bg-critical-soft',
    repair: 'text-repair-ink bg-repair-soft',
    neutral: 'text-brand bg-brand-soft',
  }
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted">{label}</span>
        {Icon && (
          <span className={`grid size-8 place-items-center rounded-lg ${tones[tone ?? 'neutral']}`}>
            <Icon className="size-4" aria-hidden />
          </span>
        )}
      </div>
      <div className="mt-3 text-4xl font-semibold tracking-tight tabular-nums">{value}</div>
    </Card>
  )
}

export function EmptyState({ Icon, title, children }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {Icon && (
        <span className="grid size-12 place-items-center rounded-full bg-healthy-soft text-healthy-ink">
          <Icon className="size-6" aria-hidden />
        </span>
      )}
      <p className="mt-3 font-semibold">{title}</p>
      {children && <p className="mt-1 text-sm text-muted">{children}</p>}
    </div>
  )
}
