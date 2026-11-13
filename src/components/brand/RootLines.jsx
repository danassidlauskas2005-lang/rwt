import { useMemo } from 'react'
import { motion } from 'motion/react'

// A root system grown fresh on every page load, with glowing "signals" travelling down it.
//
// Every root is a tapered filled shape that starts *inside* its parent, and all roots are
// merged into ONE path per layer (shadow, body, tint, highlight). Because they are a single
// shape, there are no seams or overlapping strokes: branches read as one connected system.
// Each signal is one machine, coloured by its dashboard status.

const W = 600
const H = 400

// Root colours — Rwt palette only (DESIGN.md §3)
const CLAY = '#B5653A'
const SOIL = '#4A3728'
const MOSS = '#5E6B3F'
const SAND = '#E9DFCF'

const SIGNAL = {
  healthy: { color: '#10B981', speed: 55, size: 1 },
  warning: { color: '#F59E0B', speed: 70, size: 1.15 },
  critical: { color: '#DC2626', speed: 90, size: 1.35 },
}

// Small seeded RNG (mulberry32), so one seed always grows the same system
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const DOWN = Math.PI / 2
const TIP = 0.35 // width at the very tip of every root

/** Grow one root: wanders, is pulled downward, tapers, and sprouts side roots. */
function grow(r, out, { x, y, angle, length, w0, depth, parent = -1, at = 0, forced = [] }) {
  const steps = Math.max(4, Math.round(length / 11))
  const seg = length / steps
  const widthAt = (i) => w0 + (TIP - w0) * Math.pow(i / steps, 0.85)
  const pts = [[x, y]]
  const id = out.length
  out.push({ pts, w0, steps, depth, parent, at, children: 0 })
  let a = angle
  for (let i = 1; i <= steps; i++) {
    a += (r() - 0.5) * 0.5 // wander
    a += (DOWN - a) * (0.035 + depth * 0.02) // gravity
    x += Math.cos(a) * seg
    y += Math.sin(a) * seg
    pts.push([x, y])

    const force = forced.find((f) => f.step === i)
    const sprout = depth < 3 && i > 1 && i < steps - 2 && r() < 0.24 - depth * 0.04
    if (force || sprout) {
      const side = force ? force.side : r() < 0.5 ? -1 : 1
      out[id].children++
      grow(r, out, {
        x,
        y,
        angle: a + side * (force ? force.spread : 0.45 + r() * 0.6),
        length: force ? force.length : (length - i * seg) * (0.45 + r() * 0.4),
        // A child starts a little thinner than its parent at the junction, and starts
        // inside it, so the join is seamless once everything is merged into one shape
        w0: Math.max(TIP + 0.3, widthAt(i) * (force ? 0.8 : 0.6)),
        depth: depth + 1,
        parent: id,
        at: i,
      })
    }
  }
  return id
}

/** Catmull-Rom → cubic Bézier through points. `cmd` is the first command (M or L). */
function smooth(p, cmd = 'M') {
  const f = (n) => n.toFixed(1)
  let d = `${cmd}${f(p[0][0])} ${f(p[0][1])}`
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i]
    const p1 = p[i]
    const p2 = p[i + 1]
    const p3 = p[i + 2] || p2
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(
      p2[1] - (p3[1] - p1[1]) / 6,
    )} ${f(p2[0])} ${f(p2[1])}`
  }
  return d
}

/** A root's tapered outline: left edge down, round tip, right edge back up. */
function outline(b) {
  const { pts, w0, steps } = b
  const left = []
  const right = []
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const q = pts[Math.min(i + 1, pts.length - 1)]
    const o = pts[Math.max(i - 1, 0)]
    const dx = q[0] - o[0]
    const dy = q[1] - o[1]
    const len = Math.hypot(dx, dy) || 1
    const half = (w0 + (TIP - w0) * Math.pow(i / steps, 0.85)) / 2
    const nx = (-dy / len) * half
    const ny = (dx / len) * half
    left.push([p[0] + nx, p[1] + ny])
    right.push([p[0] - nx, p[1] - ny])
  }
  return `${smooth(left)}${smooth(right.reverse(), 'L')}Z`
}

/** The full route from the top of the trunk to the tip of a root. */
function routeTo(roots, id) {
  let pts = roots[id].pts
  let b = roots[id]
  while (b.parent >= 0) {
    const parent = roots[b.parent]
    pts = parent.pts.slice(0, b.at).concat(pts)
    b = parent
  }
  return pts
}

const lengthOf = (pts) => pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0)

function buildRoots(seed) {
  const r = rng(seed)
  const roots = []
  const jitter = (v, amt) => v + (r() - 0.5) * 2 * amt
  const L = r() < 0.5 ? -1 : 1 // which side gets the first big lateral

  // Main taproot. Surface roots and big laterals are forced so the system always spreads
  // wide, but their exact position, angle and length change every load.
  grow(r, roots, {
    x: jitter(W / 2, 30),
    y: -8,
    angle: DOWN + (r() - 0.5) * 0.2,
    length: 430,
    w0: 4.2,
    depth: 0,
    forced: [
      { step: 1, side: -1, spread: jitter(1.35, 0.1), length: jitter(320, 40) }, // surface roots
      { step: 2, side: 1, spread: jitter(1.35, 0.1), length: jitter(320, 40) },
      { step: Math.round(jitter(4, 1)), side: L, spread: jitter(1.05, 0.15), length: jitter(340, 40) },
      { step: Math.round(jitter(6, 1)), side: -L, spread: jitter(1.0, 0.15), length: jitter(340, 40) },
      { step: Math.round(jitter(11, 2)), side: L, spread: jitter(0.8, 0.15), length: jitter(260, 40) },
      { step: Math.round(jitter(15, 2)), side: -L, spread: jitter(0.75, 0.15), length: jitter(240, 40) },
      { step: Math.round(jitter(23, 3)), side: r() < 0.5 ? -1 : 1, spread: jitter(0.6, 0.1), length: jitter(160, 30) },
    ],
  })

  // Stretch the system down so the deepest root runs past the bottom edge
  // (it disappears under the wave, as if it carries on into the ground)
  const maxY = Math.max(...roots.flatMap((b) => b.pts.map((p) => p[1])))
  const k = (H + 24) / maxY
  if (k > 1) roots.forEach((b) => b.pts.forEach((p) => (p[1] = p[1] > 0 ? p[1] * k : p[1])))

  // Signal routes: root tips spread left→right that run a decent distance
  const allTips = roots
    .map((b, id) => ({ id, b, end: b.pts[b.pts.length - 1] }))
    .filter(({ b }) => b.children === 0 && b.depth >= 1)
    .map((t) => ({ ...t, pts: routeTo(roots, t.id) }))
  let tips = allTips.filter((t) => lengthOf(t.pts) > 220)
  if (tips.length < 4) tips = allTips // a sparse system: use whatever tips there are
  tips.sort((a, b) => a.end[0] - b.end[0])

  return {
    // One merged shape for every root → no seams or layered look
    body: roots.map(outline).join(''),
    // Centre lines of the thicker roots, for a thin top-edge highlight
    spine: roots
      .filter((b) => b.w0 >= 1.6)
      .map((b) => smooth(b.pts.slice(0, Math.ceil(b.pts.length * 0.75))))
      .join(''),
    routes: tips.map((t) => ({ d: smooth(t.pts), length: lengthOf(t.pts) })),
  }
}

/** Tiny versions of the dashboard status icons (check / triangle / exclamation), drawn at the origin. */
function StatusSymbol({ status }) {
  const line = { fill: 'none', stroke: '#F7F3EC', strokeWidth: 0.9, strokeLinecap: 'round', strokeLinejoin: 'round' }
  if (status === 'healthy') return <path d="M-1.9 0.1 L-0.6 1.4 L1.9 -1.2" {...line} />
  if (status === 'warning')
    return (
      <g>
        <path d="M0 -2.3 L2.2 1.6 L-2.2 1.6 Z" {...line} strokeWidth="0.7" />
        <path d="M0 -0.8 V0.3" {...line} strokeWidth="0.7" />
        <circle cy="0.95" r="0.35" fill="#F7F3EC" />
      </g>
    )
  return (
    <g>
      <path d="M0 -2 V0.5" {...line} />
      <circle cy="1.75" r="0.5" fill="#F7F3EC" />
    </g>
  )
}

/**
 * @param cover   fill the whole parent (cropping edges) instead of fitting inside it
 * @param signals [{ id, status }] — one travelling orb per entry (healthy | warning | critical)
 * @param rootOpacity how strong the roots are; orbs always stay bright
 * @param seed    pass a number to always grow the same system; omit for a new one every load
 */
export default function RootLines({ className = '', cover = false, signals = [], rootOpacity = 1, seed }) {
  const growSeed = useMemo(() => seed ?? Math.floor(Math.random() * 2 ** 31), [seed])
  const { body, spine, routes } = useMemo(() => buildRoots(growSeed), [growSeed])
  const uid = `rl${growSeed}` // unique ids so two instances never share gradients

  // Spread signals across routes evenly so they don't all take the same root
  const orbs = routes.length
    ? signals
        .filter((s) => SIGNAL[s.status])
        .map((s, i, all) =>
          makeOrb(s, routes[Math.floor(((i + 0.5) / all.length) * routes.length) % routes.length], growSeed + i * 97, 1.2 + i * 1.1),
        )
    : []

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio={cover ? 'xMidYMin slice' : 'xMidYMin meet'}
      className={className}
      aria-hidden
    >
      <defs>
        {/* Gaussian blur for the orb light; region is padded so the blur isn't clipped */}
        <filter id={`${uid}-glow`} x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
        {/* Body colour: warm clay near the surface, fading through to soil brown deep down */}
        <linearGradient id={`${uid}-body`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={H + 24}>
          <stop offset="0" stopColor={CLAY} />
          <stop offset="0.45" stopColor="#8F5333" />
          <stop offset="1" stopColor={SOIL} />
        </linearGradient>
        {/* Moss drifting in from the sides, so the browns shift across the width too */}
        <linearGradient id={`${uid}-tint`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2="0">
          <stop offset="0" stopColor={MOSS} stopOpacity="0.75" />
          <stop offset="0.3" stopColor={MOSS} stopOpacity="0" />
          <stop offset="0.7" stopColor={MOSS} stopOpacity="0" />
          <stop offset="1" stopColor={MOSS} stopOpacity="0.6" />
        </linearGradient>
        {/* Depth: roots dim the deeper they go. The rect also grows downward on load. */}
        <linearGradient id={`${uid}-depth`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="1" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.8" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.5" />
        </linearGradient>
        <mask id={`${uid}-mask`} maskUnits="userSpaceOnUse" x="-60" y="-60" width={W + 120} height={H + 120}>
          <motion.rect
            x="-60"
            y="-60"
            width={W + 120}
            height={H + 120}
            fill={`url(#${uid}-depth)`}
            style={{ transformBox: 'fill-box', transformOrigin: 'top' }}
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true, amount: 0.1 }}
            transition={{ duration: 2.6, ease: [0.3, 0, 0.2, 1] }}
          />
        </mask>
      </defs>

      <g opacity={rootOpacity} mask={`url(#${uid}-mask)`}>
        {/* Shadow below-right of the whole system: lifts the roots off the soil */}
        <path d={body} fill="#000" fillOpacity="0.55" transform="translate(1 1.5)" />
        <path d={body} fill={`url(#${uid}-body)`} />
        <path d={body} fill={`url(#${uid}-tint)`} />
        {/* Thin highlight along the top of the thicker roots: a rounded, 3D body */}
        <path d={spine} fill="none" stroke={SAND} strokeOpacity="0.3" strokeWidth="0.6" strokeLinecap="round" transform="translate(-0.5 -0.6)" />
      </g>

      {/* Machine signals: one orb per machine, coloured by its live status */}
      {orbs.map((o) => (
        <SignalOrb key={`${o.id}-${o.status}`} o={o} glow={`${uid}-glow`} />
      ))}
    </svg>
  )
}

/**
 * Settings for one travelling signal orb.
 * Irregular flicker, different per orb so they never pulse in sync; critical flickers
 * harder and faster. The light grows and shrinks with the flicker.
 */
export function makeOrb(s, route, seed, delay) {
  const cfg = SIGNAL[s.status]
  const fr = rng(seed)
  const depth = s.status === 'critical' ? 0.55 : s.status === 'warning' ? 0.4 : 0.28
  const flicker = Array.from({ length: 9 }, (_, k) => (k === 0 || k === 8 ? 1 : (1 - fr() * depth).toFixed(2))).join(';')
  const flickerDur = ((s.status === 'critical' ? 0.7 : s.status === 'warning' ? 1.1 : 1.5) + fr() * 1.6).toFixed(2)
  const cuts = Array.from({ length: 7 }, () => fr()).sort()
  const flickerTimes = ['0', ...cuts.map((t) => t.toFixed(3)), '1'].join(';')
  const radii = (base) =>
    flicker
      .split(';')
      .map((v) => (base * (0.55 + ((Number(v) - (1 - depth)) / depth) * 0.6)).toFixed(2))
      .join(';')
  return {
    ...s,
    ...cfg,
    route,
    dur: route.length / cfg.speed,
    delay,
    flicker,
    flickerDur,
    flickerTimes,
    haloR: radii(7 * cfg.size),
    glowR: radii(3.8 * cfg.size),
  }
}

/**
 * A glowing status badge that travels along `o.route`. `glow` is the id of a blur filter.
 * `o.rest` (seconds, optional) is a pause between trips, so the signal is released now and then
 * instead of continuously. `scale` shrinks the whole badge.
 */
export function SignalOrb({ o, glow, scale = 1 }) {
  const rest = o.rest ?? 0
  const cycle = o.dur + rest
  const f = o.dur / cycle // share of each cycle spent travelling
  const t = (n) => n.toFixed(3)
  const move =
    rest > 0
      ? { dur: `${cycle.toFixed(2)}s`, keyPoints: '0;1;1', keyTimes: `0;${t(f)};1`, keySplines: '0.4 0 0.6 1;0 0 1 1' }
      : { dur: `${o.dur}s`, keyPoints: '0;1', keyTimes: '0;1', keySplines: '0.4 0 0.6 1' }
  const fade =
    rest > 0
      ? { dur: `${cycle.toFixed(2)}s`, values: '0;1;1;0;0', keyTimes: `0;${t(f * 0.08)};${t(f * 0.85)};${t(f)};1` }
      : { dur: `${o.dur}s`, values: '0;1;1;0', keyTimes: '0;0.08;0.85;1' }
  return (
    <g opacity="0">
      <animateMotion begin={`${o.delay}s`} repeatCount="indefinite" path={o.route.d} calcMode="spline" {...move} />
      <animate attributeName="opacity" begin={`${o.delay}s`} repeatCount="indefinite" {...fade} />
      <g transform={scale === 1 ? undefined : `scale(${scale})`}>
      {/* Soft blurred light that pulses in size and brightness like a live signal */}
      <g filter={`url(#${glow})`}>
        <animate attributeName="opacity" values={o.flicker} keyTimes={o.flickerTimes} dur={`${o.flickerDur}s`} repeatCount="indefinite" />
        <circle r={7 * o.size} fill={o.color} opacity="0.35">
          <animate attributeName="r" values={o.haloR} keyTimes={o.flickerTimes} dur={`${o.flickerDur}s`} repeatCount="indefinite" />
        </circle>
        <circle r={3.8 * o.size} fill={o.color} opacity="0.8">
          <animate attributeName="r" values={o.glowR} keyTimes={o.flickerTimes} dur={`${o.flickerDur}s`} repeatCount="indefinite" />
        </circle>
      </g>
      {/* Badge with the same symbol the dashboard uses for this status */}
      <g transform={`scale(${(o.size * 0.7).toFixed(2)})`}>
        <circle r="4.2" fill={o.color} stroke="#F7F3EC" strokeOpacity="0.85" strokeWidth="0.6" />
        <StatusSymbol status={o.status} />
      </g>
      </g>
    </g>
  )
}

export { rng, grow, smooth, outline, routeTo, lengthOf, StatusSymbol, SIGNAL, CLAY, SOIL, MOSS, SAND, DOWN }
