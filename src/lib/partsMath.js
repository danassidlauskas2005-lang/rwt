// Pure helpers for the dashboard's "Parts, last 24 hours" block. No React in here, so they can be
// tested on their own.

export const HOUR = 3_600_000
export const CELLS = 24

/**
 * The sensor to show for a machine: the one closest to its normal limit. That way a hot temperature
 * is not hidden behind a calm vibration reading.
 */
export function pickSensor(sensors) {
  if (!sensors?.length) return null
  return sensors.reduce((best, s) => (s.value / s.normalMax > best.value / best.normalMax ? s : best))
}

/**
 * Where the 24 hours end. Real sensors end now. Sample data is generated once when the app loads, so
 * it ends at its last reading, or its newest cells would go empty as the page stays open.
 */
export function windowEnd(sensor, now = Date.now()) {
  return sensor.live ? now : (sensor.history.at(-1)?.t ?? now)
}

/**
 * 24 clock-hour cells, the last one being the hour that contains `end`. Each cell keeps the highest
 * reading in its hour (so a short spike is not averaged away), or null when there was no reading.
 */
export function hourlyPeaks(history, end) {
  const d = new Date(end)
  d.setMinutes(0, 0, 0)
  const lastStart = d.getTime()
  const first = lastStart - (CELLS - 1) * HOUR
  const cells = Array.from({ length: CELLS }, (_, i) => ({ start: first + i * HOUR, peak: null }))
  for (const { t, v } of history) {
    if (t < first || t >= lastStart + HOUR) continue
    const cell = cells[Math.floor((t - first) / HOUR)]
    if (cell.peak === null || v > cell.peak) cell.peak = v
  }
  return { cells, first, span: CELLS * HOUR }
}

/**
 * Colour step of one cell: 0 green (within the normal range), 1 yellow (over the normal limit),
 * 2 red (over the critical limit), -1 no reading. The limits are the same ones the rest of the app
 * uses (over normalMax = warning, over warnMax = critical), so the strip never disagrees with a
 * status label.
 */
export function level(v, normalMax, warnMax) {
  if (v === null || v === undefined) return -1
  if (v > warnMax) return 2
  if (v > normalMax) return 1
  return 0
}

/**
 * The repairs that fall inside the window, grouped by cell (0 is the oldest hour), oldest first within
 * a cell. A repair with no usable time is left out instead of landing in a wrong hour.
 */
export function repairsByCell(repairs, first, span) {
  const byCell = new Map()
  for (const r of [...(repairs ?? [])].sort((a, b) => a.completedAt - b.completedAt)) {
    if (!(r.completedAt >= first && r.completedAt < first + span)) continue
    const i = Math.floor((r.completedAt - first) / HOUR)
    byCell.set(i, [...(byCell.get(i) ?? []), r])
  }
  return byCell
}

/**
 * % change from the first two hours of readings to the latest value. Null when there is less than
 * 12 hours of readings, because a "change since yesterday" would not mean anything yet.
 */
export function changePct(history, value) {
  if (!history || history.length < 4) return null
  const t0 = history[0].t
  if (history.at(-1).t - t0 < 12 * HOUR) return null
  const early = history.filter((p) => p.t <= t0 + 2 * HOUR)
  const base = early.reduce((sum, p) => sum + p.v, 0) / early.length
  if (!(base > 0)) return null
  return Math.round(((value - base) / base) * 100)
}

/** Top of the line's scale: a little above the critical limit, or the highest reading if that is more. */
export function yMaxFor(sensor) {
  return Math.max(sensor.warnMax * 1.1, ...sensor.history.map((p) => p.v))
}

/** Height of a value on the line, in the same units as `height` (0 at the bottom). */
export const yOf = (v, yMax, height) => height - 2 - (Math.min(v, yMax) / yMax) * (height - 4)

/**
 * SVG path through the readings. A gap of more than two hours without a reading breaks the line
 * instead of drawing a straight run across missing data.
 */
export function linePath(history, first, span, width, height, yMax) {
  let d = ''
  let prev = null
  for (const { t, v } of history) {
    if (t < first || t > first + span) continue
    const x = ((t - first) / span) * width
    d += `${prev === null || t - prev > 2 * HOUR ? 'M' : 'L'}${x.toFixed(1)},${yOf(v, yMax, height).toFixed(1)} `
    prev = t
  }
  return d.trim()
}
