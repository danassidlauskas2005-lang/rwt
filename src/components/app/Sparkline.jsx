import { useEffect, useMemo, useRef } from 'react'
import { STATUS } from '../ui/Status'
import { POINTS, createLiveSensor } from './liveSensor'
import { curvePath, shrink, smoothLevels } from './chartMath'

const strokeFor = (status) => (status === 'healthy' ? '#57534e' : STATUS[status]?.stroke)

/**
 * Tiny dependency-free sparkline for machine cards.
 *
 * Static (default): draws `data` ([{ v }]) once.
 * Live: pass `live` and the `sensor`. The line keeps scrolling with made-up readings that behave like
 * the real thing (see liveSensor.js). Each new reading is handed to `onReading({ value, status })`
 * so the card can show the same number and status as the line. `initialStatus` is the machine's
 * status when the sensor starts; `status` colours the line.
 */
export default function Sparkline({ live = false, ...props }) {
  return live ? <LiveSparkline {...props} /> : <StaticSparkline {...props} />
}

/**
 * Draws the readings it is given, once. The options match the live line on the home page (`fill`,
 * `dot`, `smooth`, `fade`), so the dashboard's cards look the same as the front page's.
 *
 * With a `sensor` the height is measured against its limits (top of the graph is a little above the
 * critical limit, or the highest reading if that is more), so a calm machine reads as calm. Without
 * one the line is stretched to fill the box, as it always was.
 */
function StaticSparkline({
  data,
  sensor,
  status = 'healthy',
  width = 120,
  height = 36,
  fill = false,
  dot = false,
  smooth = false,
  fade = false,
  strokeWidth = 1.75,
}) {
  const levels = useMemo(() => {
    if (!data?.length) return null
    const vals = shrink(
      data.map((d) => d.v),
      POINTS,
    )
    if (vals.length < 2) return null
    let lo = 0
    let top = 1
    if (sensor) {
      top = vals.reduce((m, v) => Math.max(m, v), sensor.warnMax * 1.1)
    } else {
      lo = Math.min(...vals)
      top = Math.max(...vals) - lo || 1
    }
    return vals.map((v) => Math.min(1, Math.max(0, (v - lo) / top)))
  }, [data, sensor?.warnMax])
  if (!levels) return null

  // With a dot, the right edge keeps 8 px free so the dot's glow is not clipped
  const plotW = dot ? width - 8 : width
  const dx = plotW / (levels.length - 1)
  const smoothed = smooth ? smoothLevels(levels, 2) : levels
  const points = smoothed.map((L, i) => [i * dx, height - 2 - L * (height - 4)])
  const line = smooth ? curvePath(points) : `M${points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')}`
  const [lastX, lastY] = points[points.length - 1]
  const color = strokeFor(status)
  const blend = fade ? FADE : undefined

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      style={dot ? { overflowX: 'clip', overflowY: 'visible' } : undefined}
      className={dot ? undefined : 'overflow-visible'}
      aria-hidden
    >
      {fill && <path d={`${line} L${lastX.toFixed(1)},${height} L0,${height} Z`} opacity="0.13" style={{ fill: color, ...blend }} />}
      <path d={line} fill="none" strokeWidth={strokeWidth} strokeLinejoin="round" strokeLinecap="round" style={{ stroke: color, ...blend }} />
      {dot && (
        <>
          <circle cx={lastX} cy={lastY} r="7" opacity="0.2" style={{ fill: color, ...blend }} />
          <circle cx={lastX} cy={lastY} r="3.5" stroke="#fff" strokeWidth="1.5" style={{ fill: color, ...blend }} />
        </>
      )}
    </svg>
  )
}

/** `phase` (0 to 1) slides the whole line left between readings, so it scrolls smoothly. */
function toPoints(vals, phase, width, height) {
  const dx = width / (POINTS - 1)
  return vals.map((L, i) => `${((i - phase) * dx).toFixed(1)},${(height - 2 - L * (height - 4)).toFixed(1)}`).join(' ')
}

/**
 * Line, soft-fill outline and latest-reading dot for one frame.
 * `smooth`: average the readings over a window of five and draw a rounded curve (SVG path "d").
 * Otherwise the line is straight segments (SVG polyline "points"), exactly as before.
 */
function geometry(vals, phase, width, height, smooth) {
  const dx = width / (POINTS - 1)
  const lastX = (vals.length - 1 - phase) * dx
  const firstX = -phase * dx
  const levels = smooth ? smoothLevels(vals, 2) : vals
  const yOf = (L) => height - 2 - L * (height - 4)
  const dotY = yOf(levels[levels.length - 1])
  if (!smooth) {
    const line = toPoints(vals, phase, width, height)
    return { line, area: `${line} ${lastX.toFixed(1)},${height} ${firstX.toFixed(1)},${height}`, dotX: lastX, dotY }
  }
  const line = curvePath(levels.map((L, i) => [(i - phase) * dx, yOf(L)]))
  return { line, area: `${line} L${lastX.toFixed(1)},${height} L${firstX.toFixed(1)},${height} Z`, dotX: lastX, dotY }
}

// Colour changes blend over about a second instead of snapping (stroke and fill are CSS properties,
// so they are set through `style`, which lets the browser animate them).
const FADE = { transition: 'stroke 1s ease, fill 1s ease' }

// `fill` shades under the line and `dot` marks the latest reading (used by the home page preview).
// With a dot, the right edge keeps 8 px free so the dot's glow is not clipped.
// `smooth` rounds and calms the line; `fade` blends the colour when the status changes.
function LiveSparkline({
  data,
  sensor,
  initialStatus = 'healthy',
  status = initialStatus,
  onReading,
  width = 120,
  height = 36,
  fill = false,
  dot = false,
  smooth = false,
  fade = false,
  strokeWidth = 1.75,
}) {
  const plotW = dot ? width - 8 : width
  const color = strokeFor(status)
  const blend = fade ? FADE : undefined
  const geomAttr = smooth ? 'd' : 'points'
  // A fresh sensor whenever the machine's own status or reading changes (e.g. after a repair is logged)
  const sim = useMemo(
    () =>
      createLiveSensor({
        normalMax: sensor.normalMax,
        warnMax: sensor.warnMax,
        history: data,
        status: initialStatus,
        seed: (Math.random() * 2 ** 31) | 0,
      }),
    [sensor.normalMax, sensor.warnMax, sensor.value, initialStatus],
  )
  const initial = useMemo(() => geometry(sim.vals, 0, plotW, height, smooth), [sim, plotW, height, smooth])
  const svg = useRef(null)
  const line = useRef(null)
  const area = useRef(null)
  const halo = useRef(null)
  const core = useRef(null)
  const report = useRef(onReading)
  report.current = onReading

  useEffect(() => {
    const draw = (phase) => {
      const g = geometry(sim.vals, phase, plotW, height, smooth)
      line.current?.setAttribute(geomAttr, g.line)
      area.current?.setAttribute(geomAttr, g.area)
      for (const el of [halo.current, core.current]) {
        el?.setAttribute('cx', g.dotX.toFixed(1))
        el?.setAttribute('cy', g.dotY.toFixed(1))
      }
    }
    draw(0)
    report.current?.(sim.reading())

    // Always animates, even when the OS asks for reduced motion: same call as the Hairline figures.
    // (lib/forceFigureMotion.js makes a check on that setting always answer "no" anyway.)
    let raf = 0
    let last = 0
    let phase = 0
    const frame = (now) => {
      phase += Math.min(now - (last || now), 250) / 1000 / sim.tick()
      last = now
      let fresh = false
      while (phase >= 1) {
        phase -= 1
        sim.advance()
        fresh = true
      }
      if (fresh) report.current?.(sim.reading())
      draw(phase)
      raf = requestAnimationFrame(frame)
    }
    const start = () => {
      if (!raf) {
        last = 0
        raf = requestAnimationFrame(frame)
      }
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }
    // Only run while the card is on screen
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()))
    io.observe(svg.current)
    return () => {
      io.disconnect()
      stop()
    }
  }, [sim, plotW, height, smooth, geomAttr])

  const lineProps = { fill: 'none', strokeWidth, strokeLinejoin: 'round', strokeLinecap: 'round', style: { stroke: color, ...blend } }
  const areaProps = { opacity: 0.13, style: { fill: color, ...blend } }

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      // Hide the part of the line that has scrolled off the left, but let the dot's glow breathe
      style={dot ? { overflowX: 'clip', overflowY: 'visible' } : undefined}
      className={dot ? undefined : 'overflow-hidden'}
      aria-hidden
    >
      {fill && (smooth ? <path ref={area} d={initial.area} {...areaProps} /> : <polygon ref={area} points={initial.area} {...areaProps} />)}
      {smooth ? <path ref={line} d={initial.line} {...lineProps} /> : <polyline ref={line} points={initial.line} {...lineProps} />}
      {dot && (
        <>
          <circle ref={halo} cx={initial.dotX} cy={initial.dotY} r="7" opacity="0.2" style={{ fill: color, ...blend }} />
          <circle ref={core} cx={initial.dotX} cy={initial.dotY} r="3.5" stroke="#fff" strokeWidth="1.5" style={{ fill: color, ...blend }} />
        </>
      )}
    </svg>
  )
}
