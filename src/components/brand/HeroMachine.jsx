import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { CLAY, DOWN, SIGNAL, SOIL, SignalOrb, grow, lengthOf, makeOrb, outline, rng, routeTo, smooth } from './RootLines'

// Hero layout I: one detailed isometric pump set standing on the bottom edge of the dark hero.
// Its roots break through into the cream section below and carry that machine's live status.
//
// The SVG is taller than its box: the box only covers the part above ground (W × G), and the
// roots hang below it, overlapping the next section. The next section sits above it (z-10)
// so its text stays readable over the roots.

const W = 520
const H = 720
const G = 360 // ground = bottom edge of the hero
const S = 2.3 // machine scale (world units → px)

const BONE = '#F7F3EC'
const BARK = '#2B211A'
const FACE = { top: '#3d2e24', left: '#2e231b', right: '#251c15' }
const CLIP = { top: CLAY, left: '#9a5531', right: '#7d4427' }
const EDGE = { stroke: BONE, strokeOpacity: 0.75, strokeWidth: 0.42, strokeLinejoin: 'round', strokeLinecap: 'round' }
const FINE = { stroke: BONE, strokeOpacity: 0.32, strokeWidth: 0.32, fill: 'none', strokeLinecap: 'round' }

// ── Isometric helpers ───────────────────────────────────────────────────────
const C30 = Math.cos(Math.PI / 6)
const P = (x, y, z) => [(x - y) * C30, (x + y) / 2 - z]
const f2 = (n) => n.toFixed(2)
const pts = (list) => list.map((p) => P(...p).map(f2).join(',')).join(' ')
const path = (list, close) => list.map((p, i) => `${i ? 'L' : 'M'}${P(...p).map(f2).join(' ')}`).join('') + (close ? 'Z' : '')
const angles = (a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => a0 + ((a1 - a0) * i) / n)
const FULL = angles(0, Math.PI * 2, 36)
const VISIBLE = angles(-Math.PI / 4, (Math.PI * 3) / 4, 20) // the half of a ring facing the viewer

/** Points on a circle around an axis ('x' | 'y' | 'z') at position `at`, centred on (c1, c2). */
const circle = (axis, at, c1, c2, r, list = FULL) =>
  list.map((t) => {
    const u = r * Math.cos(t)
    const v = r * Math.sin(t)
    return axis === 'x' ? [at, c1 + u, c2 + v] : axis === 'y' ? [c1 + u, at, c2 + v] : [c1 + u, c2 + v, at]
  })

function hull(p) {
  const s = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo = []
  const up = []
  for (const q of s) {
    while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop()
    lo.push(q)
  }
  for (const q of s.reverse()) {
    while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop()
    up.push(q)
  }
  return lo.slice(0, -1).concat(up.slice(0, -1))
}

function Box({ at: [x, y, z], size: [w, d, h], fill = FACE, edge = EDGE }) {
  const t = z + h
  return (
    <g>
      <polygon points={pts([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, t], [x, y + d, t]])} fill={fill.left} {...edge} />
      <polygon points={pts([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, t], [x + w, y, t]])} fill={fill.right} {...edge} />
      <polygon points={pts([[x, y, t], [x + w, y, t], [x + w, y + d, t], [x, y + d, t]])} fill={fill.top} {...edge} />
    </g>
  )
}

/** A cylinder along an axis; the end at `to` is the one facing the viewer. */
function Cyl({ axis, from, to, c1, c2, r, side = FACE.left, cap = FACE.right, rings = [], capFill, children }) {
  const a = circle(axis, from, c1, c2, r)
  const b = circle(axis, to, c1, c2, r)
  const outlinePts = hull([...a, ...b].map((p) => P(...p)))
  return (
    <g>
      <polygon points={outlinePts.map((q) => q.map(f2).join(',')).join(' ')} fill={side} {...EDGE} />
      {rings.map((at) => (
        <path key={at} d={path(circle(axis, at, c1, c2, r, VISIBLE))} {...FINE} />
      ))}
      <path d={path(b, true)} fill={capFill ?? cap} {...EDGE} />
      {children}
    </g>
  )
}

const Dot = ({ axis, at, c1, c2, r = 1, ...props }) => <path d={path(circle(axis, at, c1, c2, r), true)} {...props} />

// ── The machine: a pump driven by a motor on a skid, with a control panel ───
function PumpSet({ status }) {
  const light = SIGNAL[status]?.color ?? '#A8A29E'
  const blink = status === 'critical' ? '0.9s' : status === 'warning' ? '1.5s' : '2.6s'
  // Panel screen: a calm trace that climbs at the end when something is wrong
  const climb = status === 'critical' ? 9 : status === 'warning' ? 5 : 0
  const trace = Array.from({ length: 15 }, (_, i) => {
    const wobble = Math.sin(i * 1.7) * 1.1 + Math.sin(i * 0.6) * 0.8
    const rise = i > 10 ? ((i - 10) / 4) * climb : 0
    return [40 + i, -28.75, 59 + wobble + rise]
  })
  const needle = status === 'critical' ? 0.35 : status === 'warning' ? 1.1 : 2.1 // radians in the dial

  return (
    <g>
      {/* Contact shadow */}
      <polygon points={pts([[-66, -36, 0], [66, -36, 0], [66, 36, 0], [-66, 36, 0]])} fill="#000" opacity="0.5" filter="url(#hm-soft)" />

      {/* Skid with anchor bolts */}
      <Box at={[-60, -30, 0]} size={[120, 60, 6]} />
      <path d={path([[-60, 30, 2.5], [60, 30, 2.5], [60, -30, 2.5]])} {...FINE} />
      {[[-55, -25], [55, -25], [-55, 25], [55, 25], [0, 25], [0, -25]].map(([x, y]) => (
        <Dot key={`${x}${y}`} axis="z" at={6} c1={x} c2={y} r={1.3} fill="#E9DFCF" fillOpacity="0.55" />
      ))}

      {/* Discharge pipe running off to the back, with a flange */}
      <Cyl axis="x" from={-72} to={-68} c1={-2} c2={52} r={7.5} />
      <Cyl axis="x" from={-68} to={-38} c1={-2} c2={52} r={5} rings={[-60, -50]} />

      {/* Pump: feet, volute body, top flange, riser pipe */}
      <Box at={[-52, -16, 6]} size={[28, 28, 3]} />
      <Cyl axis="z" from={9} to={40} c1={-38} c2={-2} r={15} cap={FACE.top} rings={[15, 22, 34]} />
      <Cyl axis="z" from={40} to={43} c1={-38} c2={-2} r={17} cap={FACE.top} />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2
        return <Dot key={i} axis="z" at={43} c1={-38 + Math.cos(a) * 15} c2={-2 + Math.sin(a) * 15} r={0.9} fill="#E9DFCF" fillOpacity="0.5" />
      })}
      <Cyl axis="z" from={43} to={57} c1={-38} c2={-2} r={5} cap={FACE.top} />

      {/* Pressure gauge on the riser */}
      <Box at={[-34, -3, 49]} size={[2, 2, 1.5]} />
      <Cyl axis="x" from={-33} to={-30.5} c1={-2} c2={51} r={4.4} capFill="#E9DFCF">
        <path
          d={path([[-30.4, -2, 51], [-30.4, -2 + Math.cos(needle) * 3.2, 51 + Math.sin(needle) * 3.2]])}
          stroke={status === 'healthy' ? BARK : light}
          strokeWidth="0.6"
          strokeLinecap="round"
        />
        <path d={path(circle('x', -30.4, -2, 51, 3.4, angles(0.2, 2.6, 10)))} fill="none" stroke={BARK} strokeOpacity="0.35" strokeWidth="0.3" />
      </Cyl>

      {/* Suction pipe coming towards us, with a bolted flange */}
      <Cyl axis="y" from={-2} to={36} c1={-38} c2={18} r={6} cap={FACE.left} rings={[14, 26]} />
      <Cyl axis="y" from={36} to={39} c1={-38} c2={18} r={8.5} cap={FACE.left} />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2 + 0.5
        return <Dot key={i} axis="y" at={39.05} c1={-38 + Math.cos(a) * 6.6} c2={18 + Math.sin(a) * 6.6} r={0.8} fill="#E9DFCF" fillOpacity="0.55" />
      })}

      {/* Coupling guard between pump and motor */}
      <Box at={[-24, -9, 12]} size={[16, 14, 22]} />
      {[-20, -16, -12].map((x) => (
        <path key={x} d={path([[x, 5, 15], [x, 5, 31]])} {...FINE} />
      ))}
      {[-5, -1, 3].map((y) => (
        <path key={y} d={path([[-8, y, 15], [-8, y, 31]])} {...FINE} />
      ))}

      {/* Control panel on a post, behind the motor */}
      <Box at={[46, -31, 6]} size={[3, 3, 42]} />
      <Box at={[36, -34, 48]} size={[22, 5, 26]} />
      <polygon points={pts([[39, -28.8, 54.5], [55, -28.8, 54.5], [55, -28.8, 70.5], [39, -28.8, 70.5]])} fill="#15100c" {...EDGE} strokeOpacity="0.4" />
      <path d={path([[40, -28.75, 57], [54, -28.75, 57]])} stroke={BONE} strokeOpacity="0.12" strokeWidth="0.3" />
      <path d={path(trace)} fill="none" stroke={light} strokeWidth="0.55" strokeLinejoin="round" strokeLinecap="round" />
      {['healthy', 'warning', 'critical'].map((s, i) => (
        <Dot key={s} axis="y" at={-28.8} c1={42 + i * 4} c2={51} r={0.85} fill={SIGNAL[s].color} fillOpacity={s === status ? 1 : 0.22} />
      ))}

      {/* Motor: feet, finned body, fan cover with grille */}
      <Box at={[-2, -14, 6]} size={[8, 24, 4]} />
      <Box at={[34, -14, 6]} size={[8, 24, 4]} />
      <Cyl axis="x" from={-8} to={46} c1={-2} c2={27} r={17} rings={[-4, 0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44]} />
      <Cyl axis="x" from={46} to={55} c1={-2} c2={27} r={16} side="#33261d">
        {[12.5, 8.5, 4.5].map((r) => (
          <path key={r} d={path(circle('x', 55, -2, 27, r), true)} {...FINE} strokeOpacity="0.45" />
        ))}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i / 8) * Math.PI * 2
          return <path key={i} d={path([[55, -2 + Math.cos(a) * 4.5, 27 + Math.sin(a) * 4.5], [55, -2 + Math.cos(a) * 12.5, 27 + Math.sin(a) * 12.5]])} {...FINE} />
        })}
      </Cyl>

      {/* Terminal box on top, cable to the panel */}
      <Box at={[12, -12, 42]} size={[14, 14, 8]} />
      <Box at={[13, -11, 50]} size={[12, 12, 1.4]} />
      <path d={smooth([P(26, -8, 47), P(34, -18, 40), P(42, -27, 46), P(46, -30, 49)])} fill="none" stroke="#120d0a" strokeWidth="1.6" strokeLinecap="round" />
      <path d={smooth([P(26, -8, 47), P(34, -18, 40), P(42, -27, 46), P(46, -30, 49)])} fill="none" stroke={BONE} strokeOpacity="0.35" strokeWidth="0.3" strokeLinecap="round" transform="translate(-0.2 -0.4)" />

      {/* Nameplate */}
      <polygon points={pts([[20, 15.3, 21], [32, 15.3, 21], [32, 15.3, 30], [20, 15.3, 30]])} fill="#E9DFCF" fillOpacity="0.85" {...EDGE} strokeOpacity="0.4" />
      {[27.5, 25, 23].map((z, i) => (
        <path key={z} d={path([[21.5, 15.35, z], [i === 0 ? 30.5 : 28 - i, 15.35, z]])} stroke={BARK} strokeOpacity="0.55" strokeWidth="0.45" />
      ))}

      {/* The Rwt clip: strap around the motor, sensor body, antenna, status light */}
      {[4, 9].map((x) => (
        <path key={x} d={path(circle('x', x, -2, 27, 17.3, VISIBLE))} fill="none" stroke={CLAY} strokeWidth="0.9" strokeLinecap="round" />
      ))}
      <Box at={[2, 15, 20]} size={[9, 4, 13]} fill={CLIP} />
      <path d={path([[9.5, 17, 33], [9.5, 17, 40]])} stroke={BONE} strokeOpacity="0.8" strokeWidth="0.45" strokeLinecap="round" />
      <Dot axis="z" at={40.4} c1={9.5} c2={17} r={0.9} fill={BONE} />
      <circle cx={P(5.5, 19.1, 28.5)[0]} cy={P(5.5, 19.1, 28.5)[1]} r="4" fill={light} filter="url(#hm-soft)">
        <animate attributeName="opacity" values="0.2;0.85;0.2" dur={blink} repeatCount="indefinite" />
      </circle>
      <Dot axis="y" at={19.05} c1={5.5} c2={28.5} r={1.15} fill={light} stroke={BONE} strokeOpacity="0.7" strokeWidth="0.25" />
      <path d={path([[3.5, 19.05, 23], [9.5, 19.05, 23]])} stroke={BONE} strokeOpacity="0.6" strokeWidth="0.35" strokeLinecap="round" />
    </g>
  )
}

// ── Roots ───────────────────────────────────────────────────────────────────
// Where the machine sits in the SVG: the front corner of its skid stands on the ground line
const TX = W / 2 - 6.5 * S
const TY = G - 1 - 45 * S
const sk = (x, y, z) => {
  const [px, py] = P(x, y, z)
  return [TX + px * S, TY + py * S]
}
// Six L-shaped pipes leave the skid: four along the long (front-left) face, two along the short
// (front-right) face. Each one runs out from the wall, then turns down; its roots grow out of the
// open end. `at` = where it leaves the face (x on the long face, y on the short one), `run` = how
// far it sticks out, `h` = how high above the ground line (the hero's bottom edge) its open end
// sits in px, `lean` = which way its roots drift (positive = left).
const PIPE_R = 2.3
const Z0 = 3 // height on the skid where the pipes leave the wall
const PIPE = { side: '#4a382c', cap: '#5b4636', flange: '#3a2c22' }
const PIPES = [
  // The pump's suction pipe and its bolted flange stand in front of this face between about x -55
  // and x -36, and from the viewer's side they hide any pipe that leaves the wall there. So the
  // first pipe starts clear of it (about 12 px of daylight on screen) and the rest are spaced evenly.
  { face: 'L', at: -28, run: 10, h: 60, lean: 0.3 },
  { face: 'L', at: -10, run: 15, h: 46, lean: 0.26 },
  { face: 'L', at: 8, run: 9, h: 32, lean: 0.14 },
  { face: 'L', at: 28, run: 13, h: 15, lean: 0.04 },
  { face: 'R', at: -22, run: 10, h: 28, lean: -0.4 },
  { face: 'R', at: 2, run: 9, h: 11, lean: -0.22 },
].map((p) => {
  const wx = p.face === 'L' ? p.at : 60 + p.run // world position of the elbow
  const wy = p.face === 'L' ? 30 + p.run : p.at
  // Height of the open end, solved from "h px above the ground line" (the front corner stands on it)
  const mz = Math.min((wx + wy) / 2 - 45 - (1 - p.h) / S, Z0 - 6)
  return { ...p, wx, wy, mz }
})
// Where each pipe's open end lands in the SVG, which is where its roots start
const STARTS = PIPES.map((p) => sk(p.wx, p.wy, p.mz))

/** One L-shaped pipe: out from the wall, then down, with flanges and a rounded elbow. */
function Pipe({ p }) {
  const onLong = p.face === 'L'
  const axis = onLong ? 'y' : 'x'
  const wall = onLong ? 30 : 60
  const elbowAt = onLong ? p.wy : p.wx
  const [ex, ey] = P(p.wx, p.wy, Z0)
  return (
    <g>
      <Cyl axis={axis} from={wall} to={wall + 1.4} c1={p.at} c2={Z0} r={PIPE_R * 1.55} side={PIPE.flange} cap={PIPE.cap} />
      <Cyl axis={axis} from={wall + 1.4} to={elbowAt} c1={p.at} c2={Z0} r={PIPE_R} side={PIPE.side} cap={PIPE.cap} />
      <Cyl axis="z" from={p.mz} to={p.mz + 2.6} c1={p.wx} c2={p.wy} r={PIPE_R * 1.5} side={PIPE.flange} cap={PIPE.cap} />
      <Cyl axis="z" from={p.mz + 2.6} to={Z0} c1={p.wx} c2={p.wy} r={PIPE_R} side={PIPE.side} cap={PIPE.cap} />
      <circle cx={f2(ex)} cy={f2(ey)} r={PIPE_R * 1.3} fill={PIPE.side} {...EDGE} />
    </g>
  )
}

// Drawn after the machine so the pipes sit in front of the skid (back to front within each face)
const Pipes = () => (
  <g>
    {PIPES.map((p) => (
      <Pipe key={`${p.face}${p.at}`} p={p} />
    ))}
  </g>
)

/** True below the `lg` breakpoint, where the machine stacks under the text */
function useNarrow() {
  const query = '(max-width: 1023.98px)'
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setNarrow(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return narrow
}

function buildRoots(seed, trunks) {
  const r = rng(seed)
  const j = (v, a) => v + (r() - 0.5) * 2 * a
  const roots = []
  const ranges = [] // which roots belong to which pipe
  trunks.forEach(({ x, y, lean, w0, length, reach }) => {
    const L = r() < 0.5 ? -1 : 1
    const first = roots.length
    grow(r, roots, {
      x,
      y,
      angle: DOWN + lean + (r() - 0.5) * 0.15,
      length,
      w0,
      depth: 0,
      forced: [
        { step: Math.round(j(5, 1)), side: L, spread: j(0.8, 0.15), length: j(reach, 30) },
        { step: Math.round(j(9, 1)), side: -L, spread: j(0.75, 0.15), length: j(reach * 0.85, 30) },
        { step: Math.round(j(15, 2)), side: L, spread: j(0.65, 0.15), length: j(reach * 0.7, 25) },
      ],
    })
    ranges.push([first, roots.length])
  })
  // The paths (pipe → root tip) that signals from each pipe can travel, kept per pipe
  const systems = ranges.map(([a, b]) => {
    const all = []
    for (let id = a; id < b; id++) {
      if (roots[id].children !== 0) continue
      const p = routeTo(roots, id)
      all.push({ d: smooth(p), length: lengthOf(p), deep: roots[id].depth >= 1 })
    }
    const good = all.filter((q) => q.deep && q.length > 170)
    return good.length ? good : all.sort((u, v) => v.length - u.length).slice(0, 2)
  })
  return {
    body: roots.map(outline).join(''),
    spine: roots
      .filter((b) => b.w0 >= 1.8)
      .map((b) => smooth(b.pts.slice(0, Math.ceil(b.pts.length * 0.7))))
      .join(''),
    systems,
  }
}

/**
 * @param machine { id, name, status } — the machine to feature (most urgent is best); sets the lights on the pump
 * @param fleet   [{ id, status }] — every machine on the dashboard. Each pipe's signals take one machine's
 *                status, so the roots carry red, amber and green together, not just the featured machine's colour.
 * @param seed    pass a number to always grow the same roots; omit for new ones every load
 */
export default function HeroMachine({ machine, fleet = [], className = '', seed }) {
  const status = machine?.status === 'repair' ? 'warning' : machine?.status
  const growSeed = useMemo(() => seed ?? Math.floor(Math.random() * 2 ** 31), [seed])

  const tx = TX
  const ty = TY

  const narrow = useNarrow()

  // Each pipe grows its own root system from its open end, down past the bottom edge of the hero
  const roots = useMemo(
    () =>
      buildRoots(
        growSeed,
        PIPES.map(({ lean }, i) => ({
          x: STARTS[i][0],
          y: STARTS[i][1],
          lean,
          w0: 4.2 - (i % 3) * 0.4,
          length: (H + 30 - STARTS[i][1]) * 1.12,
          reach: 120,
        })),
      ),
    [growSeed],
  )

  // Every pipe releases signals on its own random rhythm: a random root, a random start time and
  // a random pause between releases (some pipes also get a second signal on another root).
  const machineId = machine?.id ?? 'machine'
  // One status per pipe, taken from the dashboard machines in order (in repair counts as amber;
  // offline machines send no signal). With no fleet given, every pipe falls back to the featured status.
  const fleetKey = fleet.map((m) => `${m.id}:${m.status}`).join('|')
  const pipeStatuses = useMemo(() => {
    const live = fleet.map((m) => (m.status === 'repair' ? 'warning' : m.status)).filter((s) => SIGNAL[s])
    return PIPES.map((_, i) => (live.length ? live[i % live.length] : status))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fleetKey, status])
  const orbs = useMemo(() => {
    const r = rng(growSeed + 7919)
    const out = []
    roots.systems.forEach((routes, i) => {
      const st = pipeStatuses[i]
      if (!routes.length || !SIGNAL[st]) return
      const pool = routes.slice().sort(() => r() - 0.5)
      const n = routes.length > 1 && r() < 0.35 ? 2 : 1
      pool.slice(0, n).forEach((route, k) => {
        const o = makeOrb({ id: `${machineId}-${i}-${k}`, status: st }, route, growSeed + i * 53 + k * 17, r() * 8)
        out.push({ ...o, rest: 1.5 + r() * 7 })
      })
    })
    return out
  }, [roots, pipeStatuses, machineId, growSeed])

  return (
    <div className={`pointer-events-none relative ${className}`} style={{ aspectRatio: `${W} / ${G}` }} aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute left-0 top-0 block h-auto w-full">
        <defs>
          <filter id="hm-soft" x="-200%" y="-200%" width="500%" height="500%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
          <filter id="hm-glow" x="-200%" y="-200%" width="500%" height="500%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
          <filter id="hm-blur1" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="1.2" />
          </filter>
          {/* Warm clay where the roots leave the machine (reads on the dark hero), deepening to soil
              brown further down (reads on the cream page) */}
          <linearGradient id="hm-body" gradientUnits="userSpaceOnUse" x1="0" y1="200" x2="0" y2={H}>
            <stop offset="0" stopColor={CLAY} />
            <stop offset="0.3" stopColor="#A55D37" />
            <stop offset="0.6" stopColor="#7E4B30" />
            <stop offset="1" stopColor={SOIL} />
          </linearGradient>
          {/* Roots fade out with distance from the machine, so they never end at a hard edge */}
          {/* Full strength on the machine, easing off once the roots reach the cream page so the
              heading stays calm and readable */}
          <linearGradient id="hm-fade" gradientUnits="userSpaceOnUse" x1="0" y1="200" x2="0" y2={H}>
            <stop offset="0" stopColor="#fff" stopOpacity="1" />
            <stop offset="0.32" stopColor="#fff" stopOpacity="1" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.5" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.08" />
          </linearGradient>
          <radialGradient id="hm-soil" gradientUnits="userSpaceOnUse" cx={tx} cy={G} r={260}>
            <stop offset="0" stopColor="#E9DFCF" stopOpacity="0.9" />
            <stop offset="1" stopColor="#E9DFCF" stopOpacity="0" />
          </radialGradient>
          {/* Stacked layout: the signals dim once they pass below the hero, where the next heading sits */}
          <linearGradient id="hm-orbfade" gradientUnits="userSpaceOnUse" x1="0" y1={G - 10} x2="0" y2={G + 90}>
            <stop offset="0" stopColor="#fff" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.2" />
          </linearGradient>
          <mask id="hm-orbmask" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            <rect x="0" y="0" width={W} height={H} fill="url(#hm-orbfade)" />
          </mask>
          <mask id="hm-mask" maskUnits="userSpaceOnUse" x="0" y="200" width={W} height={H - 200}>
            <motion.rect
              x="0"
              y="200"
              width={W}
              height={H - 200}
              fill="url(#hm-fade)"
              style={{ transformBox: 'fill-box', transformOrigin: 'top' }}
              initial={{ scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 2.6, delay: 0.6, ease: [0.3, 0, 0.2, 1] }}
            />
          </mask>
        </defs>

        {/* Below ground (on the cream page): a soft patch of soil */}
        <rect x="0" y={G} width={W} height={H - G} fill="url(#hm-soil)" />

        {/* The machine, standing on the edge of the hero */}
        <motion.g initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.2 }}>
          <g transform={`translate(${f2(tx)} ${f2(ty)}) scale(${S})`}>
            <PumpSet status={status} />
            <Pipes />
          </g>
        </motion.g>

        {/* Roots grow out of the open end of each pipe, over the hero and on into the cream page.
            Drawn after the machine so they sit in front of it. */}
        <g mask="url(#hm-mask)" opacity="0.9">
          <path d={roots.body} fill={BARK} fillOpacity="0.16" transform="translate(1.2 1.8)" />
          <path d={roots.body} fill="url(#hm-body)" />
          <path d={roots.spine} fill="none" stroke="#F7F3EC" strokeOpacity="0.35" strokeWidth="0.6" strokeLinecap="round" transform="translate(-0.5 -0.6)" />
        </g>
        {/* Signals flow out of the pipes along the roots; fainter when stacked. The badge is drawn
            larger here than on the login page, because this drawing is scaled down more and the
            status symbol inside it has to stay readable. */}
        <g mask={narrow ? 'url(#hm-orbmask)' : undefined}>
          {orbs.map((o) => (
            <SignalOrb key={`${o.id}-${o.status}`} o={o} glow="hm-glow" scale={narrow ? 1.75 : 2} />
          ))}
        </g>
      </svg>
    </div>
  )
}
