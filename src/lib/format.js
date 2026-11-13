export function timeAgo(ts) {
  if (!ts) return 'never'
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000))
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return `${d} day${d === 1 ? '' : 's'} ago`
}

export const fmtTime = (ts) =>
  new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

export const fmtDate = (ts) =>
  new Date(ts).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })

/** % above the top of the normal band, e.g. 8.0 vs 4.5 → 78 */
export const pctAboveNormal = (value, normalMax) =>
  Math.max(0, Math.round(((value - normalMax) / normalMax) * 100))

/** Voice rule: what happened, with number + unit. */
export function alertMessage(alert, machine) {
  const s = machine?.sensors.find((x) => x.key === alert.sensorKey)
  if (!s || alert.value == null) return alert.description || alert.title || ''
  const pct = pctAboveNormal(alert.value, s.normalMax)
  return `${s.label} on ${machine.name} is ${pct}% above normal (${alert.value} ${s.unit}).`
}

export function sensorState(sensor) {
  if (sensor.value > sensor.warnMax) return 'critical'
  if (sensor.value > sensor.normalMax) return 'warning'
  return 'healthy'
}
