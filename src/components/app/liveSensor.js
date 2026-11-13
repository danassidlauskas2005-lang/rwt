// A made-up sensor that tells a small story, so a card's number, status and line always agree.
// No React in here on purpose: it is plain logic you can run and test on its own.
//
// Readings are in the sensor's real units (mm/s, °C...). "Level" (L) is the same reading placed on
// the chart: 0 = bottom, 1 = top, with the normal and warning limits at fixed heights (Ln, Lw).
//
// STORIES: instead of wandering at random, each sensor lives through a short story, then starts a new
// one (picked at random), forever:
//
//   full     calm -> Warning -> Critical -> In repair -> Healthy
//   warnfix  calm -> Warning -> In repair -> Healthy
//   service  calm -> creeps up, still under the limit -> In repair (a planned check) -> Healthy
//
// Everything inside a story is random: which story, how long each part lasts, and how bad it gets
// (how high into Warning or Critical the reading climbs). The level glides between parts in smooth
// ramps, so the line never jumps.
//
// Status comes from the data, using the same limits as the dashboard (see sensorState in
// lib/format.js): above `normalMax` is Warning, above `warnMax` is Critical. A small margin on each
// limit stops it flickering while a reading crosses. "In repair" is a workflow state, not a data zone:
// the story switches it on for the repair part, and the readings sink back to normal during it.

export const POINTS = 48 // readings visible on the line at once

// Seconds between readings. Slow on purpose: the whole line takes well over a minute to cross.
export const TICK = { healthy: 2.2, repair: 2.0, warning: 1.8, critical: 1.6 }

// Size of the gentle, smoothed wobble on the line, in chart units (the chart is ~32px tall)
const WOBBLE = { healthy: 0.012, repair: 0.012, warning: 0.02, critical: 0.028 }

// Each part of a story: its status, seconds spent ramping to its target level, seconds holding there
const PARTS = {
  rest: { status: 'healthy', ramp: [8, 12], hold: [24, 42] },
  creep: { status: 'healthy', ramp: [14, 22], hold: [6, 12] },
  warn: { status: 'warning', ramp: [12, 18], hold: [16, 28] },
  crit: { status: 'critical', ramp: [10, 16], hold: [16, 28] },
  repair: { status: 'repair', ramp: [18, 26], hold: [6, 12] },
}

const STORIES = [
  { weight: 3, steps: ['rest', 'warn', 'crit', 'repair'] }, // full
  { weight: 3, steps: ['rest', 'warn', 'repair'] }, // warnfix
  { weight: 2, steps: ['rest', 'creep', 'repair'] }, // service
]

const FLOOR = 0.04
const CEIL = 0.96
const clamp = (x) => Math.min(CEIL, Math.max(FLOOR, x))

function rng(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * @param normalMax, warnMax  the sensor's limits
 * @param history             [{ v }] past readings; the line starts from these
 * @param status              what the machine says it is right now: healthy | warning | critical | repair
 * @param seed                for the randomness
 */
export function createLiveSensor({ normalMax, warnMax, history = [], status: from = 'healthy', seed = 1 }) {
  const r = rng(seed)
  const between = (a, b) => a + r() * (b - a)
  const bell = () => (r() + r() + r() - 1.5) * 2 // roughly bell-shaped, about -3 to 3

  // Chart scale: from 35% of the normal limit up to 125% of the warning limit
  const lo = normalMax * 0.35
  const span = warnMax * 1.25 - lo
  const toL = (v) => (v - lo) / span
  const toV = (L) => lo + L * span
  const Ln = toL(normalMax)
  const Lw = toL(warnMax)

  // Which zone a level is in. Leaving a zone takes a bit more than entering it (hysteresis).
  const zoneOf = (L, cur) => {
    const warnAt = cur === 'healthy' ? Ln + 0.02 : Ln - 0.04
    const critAt = cur === 'critical' ? Lw - 0.04 : Lw + 0.02
    return L >= critAt ? 'critical' : L >= warnAt ? 'warning' : 'healthy'
  }

  // A level somewhere inside a zone, kept well clear of the limits
  const zoneTarget = (zone) =>
    zone === 'healthy'
      ? Ln * between(0.55, 0.75)
      : zone === 'warning'
        ? Ln + (Lw - Ln) * between(0.35, 0.8)
        : Math.min(0.93, Lw + between(0.07, 0.19))

  const goalFor = (kind) =>
    kind === 'rest'
      ? zoneTarget('healthy')
      : kind === 'creep'
        ? Ln * between(0.8, 0.93) // nearly at the limit, but not over it
        : kind === 'warn'
          ? zoneTarget('warning')
          : kind === 'crit'
            ? zoneTarget('critical')
            : Ln * between(0.5, 0.7) // repair: readings sink back to normal

  const readings = (secs, status) => Math.max(1, Math.round(secs / TICK[status]))

  // A part of a story, starting from level `fromL`
  const make = (kind, fromL) => {
    const p = PARTS[kind]
    const ramp = Math.max(2, readings(between(...p.ramp), p.status))
    const hold = readings(between(...p.hold), p.status)
    return { kind, status: p.status, from: fromL, goal: goalFor(kind), ramp, len: ramp + hold, hold }
  }

  const pickStory = (mustHave) => {
    const pool = STORIES.filter((s) => s.steps.includes(mustHave))
    let x = r() * pool.reduce((a, s) => a + s.weight, 0)
    return pool.find((s) => (x -= s.weight) < 0) ?? pool[0]
  }

  // The line starts from the machine's own history, so it matches what the dashboard shows
  const fallback = clamp(toL(normalMax * 0.7))
  const past = history.slice(-POINTS).map((d) => clamp(toL(d.v)))
  while (past.length < POINTS) past.unshift(past[0] ?? fallback)

  let status = ['healthy', 'warning', 'critical', 'repair'].includes(from) ? from : 'healthy'
  let B = past[POINTS - 1] // the underlying level, before the wobble
  let wob = 0

  // Join the story partway through: a machine that is Critical now is in the middle of "crit"
  const startKind = { healthy: 'rest', warning: 'warn', critical: 'crit', repair: 'repair' }[status]
  let story = pickStory(startKind)
  let idx = story.steps.indexOf(startKind)
  let part = make(startKind, B)
  let elapsed = 0
  if (startKind !== 'repair') {
    if (zoneOf(B, status) === status) {
      part.goal = B // already where this part wants to be: stay there
      elapsed = part.ramp + Math.floor(r() * part.hold * 0.4)
    } else {
      elapsed = 0 // not there yet: ramp to it
    }
  }

  const nextPart = () => {
    idx++
    if (idx >= story.steps.length) {
      story = pickStory('rest')
      idx = 0
    }
    part = make(story.steps[idx], B)
    elapsed = 0
  }

  const step = () => {
    elapsed++
    if (elapsed >= part.len) nextPart()
    const t = Math.min(1, elapsed / part.ramp)
    const aim = part.from + (part.goal - part.from) * (t * t * (3 - 2 * t)) // smooth ease in and out
    B += (aim - B) * 0.35
    wob = wob * 0.55 + bell() * WOBBLE[part.status]
    const L = clamp(B + wob)
    status = part.kind === 'repair' ? 'repair' : zoneOf(L, status === 'repair' ? 'healthy' : status)
    return L
  }

  const vals = [...past]
  const sts = new Array(POINTS).fill(status)
  const push = () => {
    vals.push(step())
    sts.push(status)
  }
  push() // one reading ahead of the line, ready to slide in

  return {
    /** Levels, oldest first; POINTS + 1 long (the last one is just off the right edge) */
    vals,
    /** Add a new reading and drop the oldest */
    advance() {
      vals.shift()
      sts.shift()
      push()
    },
    /** The reading at the right edge of the line, in real units, with the status it came with */
    reading: () => ({ value: toV(vals[POINTS - 1]), status: sts[POINTS - 1] }),
    /** Seconds until the next reading */
    tick: () => TICK[status],
  }
}
