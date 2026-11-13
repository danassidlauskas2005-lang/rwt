import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { CLAY, DOWN, MOSS, SAND, SIGNAL, SOIL, SignalOrb, grow, lengthOf, makeOrb, outline, rng, routeTo, smooth } from './RootLines'

// Hero scene: a few machines standing on a ground line, each with its own root system
// growing down into the soil. Orbs on a machine's roots carry that machine's dashboard
// status. Roots are grown fresh on every load; the machines are drawn in the same thin
// isometric line style as the Hairline figures, with flat face shading for depth.

const H = 440 // viewBox height; width follows the element so nothing is cropped
const G = 150 // ground line

// ── Isometric drawing ───────────────────────────────────────────────────────
const C30 = Math.cos(Math.PI / 6)
const iso = (x, y, z) => [(x - y) * C30, (x + y) * 0.5 - z]
const pts = (list) => list.map((p) => iso(...p).map((n) => n.toFixed(1)).join(',')).join(' ')

const FACE = { top: '#3d2e24', left: '#2e231b', right: '#251c15' }
const EDGE = { stroke: '#F7F3EC', strokeOpacity: 0.72, strokeWidth: 0.9, strokeLinejoin: 'round' }
const CLIP_EDGE = { stroke: CLAY, strokeOpacity: 1, strokeWidth: 1, strokeLinejoin: 'round' }

/** One shaded isometric box: [x, y, z] corner + [w, d, h] size. */
function Box({ at: [x, y, z], size: [w, d, h], clip = false }) {
  const t = z + h
  const edge = clip ? CLIP_EDGE : EDGE
  return (
    <g>
      <polygon points={pts([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, t], [x, y + d, t]])} fill={clip ? '#3a2a20' : FACE.left} {...edge} />
      <polygon points={pts([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, t], [x + w, y, t]])} fill={clip ? '#2f2219' : FACE.right} {...edge} />
      <polygon points={pts([[x, y, t], [x + w, y, t], [x + w, y + d, t], [x, y + d, t]])} fill={clip ? '#4a3527' : FACE.top} {...edge} />
    </g>
  )
}

// Each machine: boxes back-to-front, the clip-on sensor, and where its status light sits.
const MACHINES = {
  motor: {
    foot: [64, 40],
    boxes: [
      { at: [-32, -20, 0], size: [64, 40, 5] },
      { at: [-24, -15, 5], size: [44, 30, 26] },
      { at: [20, -11, 8], size: [6, 22, 20] },
      { at: [26, -3, 15], size: [10, 6, 6] },
    ],
    clip: { at: [-6, 15, 12], size: [9, 3, 11] },
  },
  pump: {
    foot: [50, 50],
    boxes: [
      { at: [-25, -25, 0], size: [50, 50, 5] },
      { at: [-12, -12, 5], size: [24, 24, 44] },
      { at: [-7, -7, 49], size: [14, 14, 5] },
      { at: [12, -4, 28], size: [20, 8, 8] },
    ],
    clip: { at: [-5, 12, 24], size: [8, 3, 10] },
  },
  gearbox: {
    foot: [60, 44],
    boxes: [
      { at: [-30, -22, 0], size: [60, 44, 5] },
      { at: [-20, -17, 5], size: [40, 34, 30] },
      { at: [-14, -11, 35], size: [28, 22, 5] },
      { at: [20, -3, 15], size: [10, 6, 6] },
    ],
    clip: { at: [-8, 17, 14], size: [9, 3, 11] },
  },
}
const KINDS = ['motor', 'pump', 'gearbox']

const STATUS_LIGHT = { healthy: SIGNAL.healthy.color, warning: SIGNAL.warning.color, critical: SIGNAL.critical.color, offline: '#A8A29E' }

function Machine({ kind, x, scale, status, name, glow, delay }) {
  const m = MACHINES[kind]
  const [w, d] = m.foot
  const lift = ((w + d) / 4) * scale // stand the front corner of the base on the ground line
  const { at, size } = m.clip
  const led = iso(at[0] + size[0] / 2, at[1] + size[1], at[2] + size[2] / 2)
  const top = Math.min(...m.boxes.map((b) => iso(b.at[0], b.at[1], b.at[2] + b.size[2])[1]))
  const light = STATUS_LIGHT[status] ?? STATUS_LIGHT.healthy
  const live = status !== 'offline'

  return (
    <motion.g initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay }}>
      <g transform={`translate(${x.toFixed(1)} ${(G - lift).toFixed(1)}) scale(${scale})`}>
        {/* Soft contact shadow on the ground */}
        <ellipse cx="0" cy={(w + d) / 4 - 2} rx={w * 0.62} ry={w * 0.2} fill="#000" opacity="0.35" filter={`url(#${glow})`} />
        {m.boxes.map((b, i) => (
          <Box key={i} {...b} />
        ))}
        {/* The Rwt clip-on sensor, in clay */}
        <Box {...m.clip} clip />
        {/* Status light on the clip: same colour as the dashboard */}
        {live && (
          <circle cx={led[0]} cy={led[1]} r="5" fill={light} opacity="0.5" filter={`url(#${glow})`}>
            <animate attributeName="opacity" values="0.25;0.7;0.25" dur={status === 'critical' ? '0.9s' : status === 'warning' ? '1.5s' : '2.6s'} repeatCount="indefinite" />
          </circle>
        )}
        <circle cx={led[0]} cy={led[1]} r="1.6" fill={light} stroke="#F7F3EC" strokeOpacity="0.6" strokeWidth="0.4" />
        {/* Label: machine name + status dot */}
        <g transform={`translate(0 ${(top - 14).toFixed(1)}) scale(${(1 / scale).toFixed(3)})`}>
          <circle cx={-name.length * 3.1 - 7} cy="-3.6" r="2.6" fill={light} />
          <text textAnchor="middle" fontSize="11" fill={SAND} fillOpacity="0.75" fontWeight="500">
            {name}
          </text>
        </g>
      </g>
    </motion.g>
  )
}

// ── Roots ───────────────────────────────────────────────────────────────────
function buildField(seed, W, xs) {
  const r = rng(seed)
  const jitter = (v, amt) => v + (r() - 0.5) * 2 * amt
  const roots = []
  const systems = xs.map((x) => {
    const start = roots.length
    const reach = Math.min(W * 0.2, 240)
    const L = r() < 0.5 ? -1 : 1
    grow(r, roots, {
      x: jitter(x, 4),
      y: G - 8,
      angle: DOWN + (r() - 0.5) * 0.2,
      length: H - G + 40,
      w0: 3.6,
      depth: 0,
      forced: [
        { step: 2, side: -1, spread: jitter(1.2, 0.12), length: jitter(reach, 30) },
        { step: 2, side: 1, spread: jitter(1.2, 0.12), length: jitter(reach, 30) },
        { step: Math.round(jitter(6, 1)), side: L, spread: jitter(0.9, 0.15), length: jitter(reach * 0.9, 30) },
        { step: Math.round(jitter(10, 2)), side: -L, spread: jitter(0.8, 0.15), length: jitter(reach * 0.75, 30) },
        { step: Math.round(jitter(16, 2)), side: r() < 0.5 ? -1 : 1, spread: jitter(0.6, 0.1), length: jitter(reach * 0.5, 20) },
      ],
    })
    const own = roots.slice(start)
    // Stretch down so the deepest root runs past the bottom (under the wave)
    const maxY = Math.max(...own.flatMap((b) => b.pts.map((p) => p[1])))
    const k = (H + 24 - G) / (maxY - G)
    if (k > 1) own.forEach((b) => b.pts.forEach((p) => (p[1] = p[1] > G ? G + (p[1] - G) * k : p[1])))
    // This machine's signal routes: its own root tips, spread left→right
    const tips = own
      .map((b, i) => ({ b, id: start + i }))
      .filter(({ b }) => b.children === 0 && b.depth >= 1)
      .map(({ b, id }) => ({ end: b.pts[b.pts.length - 1], pts: routeTo(roots, id) }))
      .filter((t) => lengthOf(t.pts) > 140)
      .sort((a, b) => a.end[0] - b.end[0])
    return tips.map((t) => ({ d: smooth(t.pts), length: lengthOf(t.pts) }))
  })

  return {
    body: roots.map(outline).join(''),
    spine: roots
      .filter((b) => b.w0 >= 1.6)
      .map((b) => smooth(b.pts.slice(0, Math.ceil(b.pts.length * 0.75))))
      .join(''),
    systems,
  }
}

/**
 * @param machines [{ id, name, status }] — up to 3, drawn left → right
 * @param seed     pass a number to always grow the same roots; omit for new ones every load
 */
export default function RootField({ machines = [], className = '', seed, rootOpacity = 0.45 }) {
  const ref = useRef(null)
  const [W, setW] = useState(1200)
  const growSeed = useMemo(() => seed ?? Math.floor(Math.random() * 2 ** 31), [seed])
  const uid = `rf${growSeed}`

  // Match the viewBox to the element's shape (rounded, so tiny resizes don't regrow roots)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      if (width && height) setW(Math.max(360, Math.round((width / height) * H / 40) * 40))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const narrow = W < 760
  const fracs = machines.length === 1 ? [0.5] : machines.length === 2 ? [0.3, 0.7] : narrow ? [0.17, 0.5, 0.83] : [0.2, 0.5, 0.8]
  const xs = machines.map((_, i) => fracs[i] * W)
  const field = useMemo(() => buildField(growSeed, W, xs), [growSeed, W, xs.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps

  // Two orbs per machine, travelling down that machine's own roots
  const orbs = machines.flatMap((m, mi) => {
    const status = m.status === 'repair' ? 'warning' : m.status
    const routes = field.systems[mi] ?? []
    if (!SIGNAL[status] || !routes.length) return []
    return [0, 1].map((j) => {
      const route = routes[Math.floor(((j + 0.5) / 2) * routes.length) % routes.length]
      return makeOrb({ id: `${m.id}-${j}`, status }, route, growSeed + mi * 131 + j * 17, 1.4 + mi * 0.7 + j * 1.9)
    })
  })

  return (
    <div ref={ref} className={className}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-full w-full" aria-hidden>
        <defs>
          <filter id={`${uid}-glow`} x="-200%" y="-200%" width="500%" height="500%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
          {/* Soil: a touch darker than the air above, deepening downward */}
          <linearGradient id={`${uid}-soil`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#000" stopOpacity="0.12" />
            <stop offset="1" stopColor="#000" stopOpacity="0.28" />
          </linearGradient>
          <linearGradient id={`${uid}-body`} gradientUnits="userSpaceOnUse" x1="0" y1={G} x2="0" y2={H + 24}>
            <stop offset="0" stopColor={CLAY} />
            <stop offset="0.45" stopColor="#8F5333" />
            <stop offset="1" stopColor={SOIL} />
          </linearGradient>
          <linearGradient id={`${uid}-tint`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2="0">
            <stop offset="0" stopColor={MOSS} stopOpacity="0.7" />
            <stop offset="0.3" stopColor={MOSS} stopOpacity="0" />
            <stop offset="0.7" stopColor={MOSS} stopOpacity="0" />
            <stop offset="1" stopColor={MOSS} stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id={`${uid}-depth`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.5" />
          </linearGradient>
          {/* Roots only exist below the ground, and grow downward on load */}
          <mask id={`${uid}-mask`} maskUnits="userSpaceOnUse" x="0" y={G} width={W} height={H - G + 40}>
            <motion.rect
              x="0"
              y={G}
              width={W}
              height={H - G + 40}
              fill={`url(#${uid}-depth)`}
              style={{ transformBox: 'fill-box', transformOrigin: 'top' }}
              initial={{ scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 2.6, delay: 0.5, ease: [0.3, 0, 0.2, 1] }}
            />
          </mask>
        </defs>

        {/* Soil below the ground line */}
        <rect x="0" y={G} width={W} height={H - G + 40} fill={`url(#${uid}-soil)`} />

        <g opacity={rootOpacity} mask={`url(#${uid}-mask)`}>
          <path d={field.body} fill="#000" fillOpacity="0.55" transform="translate(1 1.5)" />
          <path d={field.body} fill={`url(#${uid}-body)`} />
          <path d={field.body} fill={`url(#${uid}-tint)`} />
          <path d={field.spine} fill="none" stroke={SAND} strokeOpacity="0.3" strokeWidth="0.6" strokeLinecap="round" transform="translate(-0.5 -0.6)" />
        </g>

        {/* Ground line with a faint lit edge */}
        <line x1="0" y1={G} x2={W} y2={G} stroke={SAND} strokeOpacity="0.28" strokeWidth="1" />
        <line x1="0" y1={G + 1.5} x2={W} y2={G + 1.5} stroke="#000" strokeOpacity="0.35" strokeWidth="2" />

        {orbs.map((o) => (
          <SignalOrb key={`${o.id}-${o.status}`} o={o} glow={`${uid}-glow`} />
        ))}

        {machines.map((m, i) => (
          <Machine
            key={m.id}
            kind={KINDS[i % KINDS.length]}
            x={xs[i]}
            scale={narrow ? 0.9 : 1.3}
            status={m.status === 'repair' ? 'warning' : m.status}
            name={m.name}
            glow={`${uid}-glow`}
            delay={0.2 + i * 0.15}
          />
        ))}
      </svg>
    </div>
  )
}
