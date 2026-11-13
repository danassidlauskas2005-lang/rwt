import { useEffect, useMemo, useRef } from 'react'
import { STATUS } from '../ui/Status'
import { POINTS, createLiveSensor } from './liveSensor'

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

function StaticSparkline({ data, status = 'healthy', width = 120, height = 36 }) {
  if (!data?.length) return null
  const vs = data.map((d) => d.v)
  const min = Math.min(...vs)
  const max = Math.max(...vs)
  const span = max - min || 1
  const pts = vs
    .map((v, i) => `${((i / (vs.length - 1)) * width).toFixed(1)},${(height - 2 - ((v - min) / span) * (height - 4)).toFixed(1)}`)
    .join(' ')
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className="overflow-visible" aria-hidden>
      <polyline points={pts} fill="none" stroke={strokeFor(status)} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

/** `phase` (0 to 1) slides the whole line left between readings, so it scrolls smoothly. */
function toPoints(vals, phase, width, height) {
  const dx = width / (POINTS - 1)
  return vals.map((L, i) => `${((i - phase) * dx).toFixed(1)},${(height - 2 - L * (height - 4)).toFixed(1)}`).join(' ')
}

function LiveSparkline({ data, sensor, initialStatus = 'healthy', status = initialStatus, onReading, width = 120, height = 36 }) {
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
  const initial = useMemo(() => toPoints(sim.vals, 0, width, height), [sim, width, height])
  const svg = useRef(null)
  const line = useRef(null)
  const report = useRef(onReading)
  report.current = onReading

  useEffect(() => {
    const draw = (phase) => line.current?.setAttribute('points', toPoints(sim.vals, phase, width, height))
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
  }, [sim, width, height])

  return (
    <svg ref={svg} viewBox={`0 0 ${width} ${height}`} width={width} height={height} className="overflow-hidden" aria-hidden>
      <polyline ref={line} points={initial} fill="none" stroke={strokeFor(status)} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}
