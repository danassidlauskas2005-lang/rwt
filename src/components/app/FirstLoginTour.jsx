import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TOUR_STEPS } from '../../content/tour'

// The first-login tour: the real menu item is lit up and a short note sits beside it (desktop
// sidebar) or above it (phone tab bar). Words: src/content/tour.js. Started by AppShell.
const PAD = 4 // breathing room around the lit-up item
const GAP = 14 // space between the item and the note

/** The menu item for a step. The sidebar and the phone bar both carry data-tour; only one is on screen. */
function findTarget(to) {
  const all = [...document.querySelectorAll(`[data-tour="${to}"]`)]
  return (
    all.find((el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    }) ?? null
  )
}

const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), Math.max(lo, hi))

export default function FirstLoginTour({ open, onClose }) {
  const [i, setI] = useState(0)
  const [view, setView] = useState({ rect: null, vw: 0, vh: 0 })
  const [tip, setTip] = useState({ w: 288, h: 180 })
  const tipRef = useRef(null)
  const nextRef = useRef(null)
  const returnFocus = useRef(null)
  const last = TOUR_STEPS.length - 1
  const step = TOUR_STEPS[i]

  // Each time the tour opens: start from step one, and remember where focus was
  useEffect(() => {
    if (!open) return undefined
    setI(0)
    returnFocus.current = document.activeElement
    return () => returnFocus.current?.focus?.()
  }, [open])

  // Where the lit-up item is. Measured again if the window changes size.
  useLayoutEffect(() => {
    if (!open) return undefined
    const measure = () => {
      const el = findTarget(step.target)
      setView({ rect: el ? el.getBoundingClientRect() : null, vw: window.innerWidth, vh: window.innerHeight })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [open, step.target])

  // How big the note is, so it can be placed without running off the screen
  useLayoutEffect(() => {
    if (open && tipRef.current) setTip({ w: tipRef.current.offsetWidth, h: tipRef.current.offsetHeight })
  }, [open, i, view.vw])

  // Keyboard users land on Next at every step. The note is only drawn once the item has been
  // measured (`ready`), so wait for that too, or the button would not exist yet on the first step.
  const ready = view.vw > 0
  useEffect(() => {
    if (open && ready) nextRef.current?.focus()
  }, [open, i, ready])

  // Escape skips; Tab stays inside the note
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab' || !tipRef.current) return
      const stops = [...tipRef.current.querySelectorAll('button')]
      const first = stops[0]
      const lastStop = stops[stops.length - 1]
      if (!tipRef.current.contains(document.activeElement)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        lastStop.focus()
      } else if (!e.shiftKey && document.activeElement === lastStop) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open || !view.vw) return null

  const { rect: r, vw, vh } = view
  const width = Math.min(vw >= 768 ? 288 : 300, vw - 24)
  const beside = r && vw >= 768 && r.left < 320 // desktop sidebar: note to the right of the item
  let pos
  let arrow = null
  if (!r) {
    pos = { left: (vw - width) / 2, top: Math.max(12, (vh - tip.h) / 2) } // target missing: centred
  } else if (beside) {
    const top = clamp(r.top + r.height / 2 - 28, 12, vh - tip.h - 12)
    pos = { left: r.right + PAD + GAP, top }
    arrow = { left: -5, top: r.top + r.height / 2 - top - 5 }
  } else {
    const left = clamp(r.left + r.width / 2 - width / 2, 12, vw - width - 12)
    pos = { left, top: Math.max(12, r.top - PAD - GAP - tip.h) }
    arrow = { bottom: -5, left: r.left + r.width / 2 - left - 5 }
  }

  return (
    <div className="fixed inset-0 z-[70]">
      {/* The dimmed screen with a hole where the item is. It also stops clicks reaching the app. */}
      {r ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-xl motion-safe:transition-[top,left,width,height] motion-safe:duration-200"
          style={{
            top: r.top - PAD,
            left: r.left - PAD,
            width: r.width + PAD * 2,
            height: r.height + PAD * 2,
            boxShadow: '0 0 0 2px #D08A5E, 0 0 0 9999px rgba(43, 33, 26, 0.62)',
          }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-bark/60" />
      )}

      <div
        ref={tipRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
        className="absolute rounded-xl bg-bark p-4 text-bone shadow-2xl"
        style={{ width, left: pos.left, top: pos.top }}
      >
        {arrow && (
          <span
            aria-hidden
            className="absolute size-2.5 rotate-45 bg-bark"
            style={{ left: arrow.left, top: arrow.top, bottom: arrow.bottom }}
          />
        )}
        <p id="tour-title" className="font-semibold">
          {step.title}
        </p>
        <p id="tour-text" aria-live="polite" className="mt-1 text-pretty text-sm leading-relaxed text-sand/90">
          {step.text}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2">
          <span className="text-xs font-medium tabular-nums text-sand/80">
            {i + 1} of {TOUR_STEPS.length}
          </span>
          <span className="flex items-center">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-lg px-2.5 text-sm text-sand/85 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-clay-light"
            >
              Skip tour
            </button>
            {i > 0 && (
              <button
                type="button"
                onClick={() => setI(i - 1)}
                className="min-h-11 rounded-lg px-2.5 text-sm text-sand/85 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-clay-light"
              >
                Back
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={() => (i === last ? onClose() : setI(i + 1))}
              className="ml-1 min-h-11 rounded-lg bg-clay-deep px-4 text-sm font-semibold text-bone transition-[filter,scale] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay-light active:scale-[0.96]"
            >
              {i === last ? 'Done' : 'Next →'}
            </button>
          </span>
        </div>
      </div>
    </div>
  )
}
