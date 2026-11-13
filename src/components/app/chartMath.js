// Pure helpers for drawing a smooth sparkline. No React in here, so they can be tested on their own.

/**
 * Moving average: each value becomes the mean of itself and up to `k` neighbours on each side.
 * k = 2 is a window of five readings: calm, but a real jump still shows within a few seconds.
 * The ends use whatever neighbours exist (a shorter window), so the line still reaches both edges.
 * It depends only on the readings, never on scroll position, so the line does not shimmer as it slides.
 */
export function smoothLevels(vals, k = 2) {
  if (!k) return vals
  return vals.map((_, i) => {
    let sum = 0
    let n = 0
    for (let j = Math.max(0, i - k); j <= Math.min(vals.length - 1, i + k); j++) {
      sum += vals[j]
      n++
    }
    return sum / n
  })
}

/**
 * Shrinks a long run of readings to at most `n` points by averaging equal-sized stretches, so a real
 * sensor with thousands of readings draws as calmly as the 48-point sample lines. Short runs are
 * returned as they are. The last point always includes the newest reading.
 */
export function shrink(vals, n) {
  if (vals.length <= n) return vals
  const out = []
  for (let i = 0; i < n; i++) {
    const a = Math.floor((i * vals.length) / n)
    const b = Math.floor(((i + 1) * vals.length) / n)
    let sum = 0
    for (let j = a; j < b; j++) sum += vals[j]
    out.push(sum / (b - a))
  }
  return out
}

/**
 * SVG path through the points as a smooth curve (Catmull-Rom turned into Bezier segments).
 * Each control point is held between its two neighbours' heights, so the curve never overshoots
 * and draws a hump or dip that is not in the data.
 */
export function curvePath(points) {
  const f = (n) => n.toFixed(1)
  if (!points.length) return ''
  let d = `M${f(points[0][0])},${f(points[0][1])}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(points.length - 1, i + 2)]
    const lo = Math.min(p1[1], p2[1])
    const hi = Math.max(p1[1], p2[1])
    const hold = (y) => Math.min(hi, Math.max(lo, y))
    d +=
      ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(hold(p1[1] + (p2[1] - p0[1]) / 6))}` +
      ` ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(hold(p2[1] - (p3[1] - p1[1]) / 6))}` +
      ` ${f(p2[0])},${f(p2[1])}`
  }
  return d
}
