import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, RotateCcw } from 'lucide-react'
import {
  BRIEF_ROWS,
  CONTACT_INTRO,
  CONTACT_PROMISES,
  QUESTIONS,
  checkName,
  checkReach,
  deliver,
  labelOf,
  nextStepAfter,
  nextSteps,
  optionsFor,
  pathFor,
  tidy,
  titleFor,
} from '../../content/contact'

// The smart contact form on the home page (#contact). Questions and logic: src/content/contact.js.
// Nothing is sent anywhere: see deliver() in that file.

const EMPTY = { what: '', whatOther: '', count: '', when: '', budget: '', name: '', reach: '', note: '' }

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.7, ease: 'easeOut' },
}

const BTN =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] font-semibold transition duration-200 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay-deep disabled:pointer-events-none disabled:opacity-50'
const PRIMARY = `${BTN} bg-clay-deep px-6 text-bone hover:brightness-110`
const QUIET = `${BTN} px-4 text-soil hover:bg-soil/5`

// Colours live in their own pieces so an error state replaces them instead of fighting them
const FIELD_BASE = 'mt-1.5 w-full rounded-lg border bg-white px-3 text-base text-bark outline-none transition-colors focus:ring-2'
const FIELD_OK = 'border-soil/25 focus:border-clay-deep focus:ring-clay-deep/25'
const FIELD_BAD = 'border-critical-ink focus:border-critical-ink focus:ring-critical-ink/25'
const FIELD = `${FIELD_BASE} ${FIELD_OK}`

export default function ContactForm() {
  const [a, setA] = useState(EMPTY)
  const [step, setStep] = useState('what')
  const [done, setDone] = useState(null) // null while answering, then { sent }
  const [sending, setSending] = useState(false)
  // Which required fields the visitor has left or tried to submit, so errors never greet an empty form
  const [touched, setTouched] = useState({ name: false, reach: false })
  const nameRef = useRef(null)
  const reachRef = useRef(null)
  const headRef = useRef(null)
  // The stage we last moved focus for. Starts as the current stage, so mounting never steals focus.
  const focusedStage = useRef(`${step}|${done ? 'done' : ''}`)

  const path = useMemo(() => pathFor(a), [a])
  const index = Math.max(0, path.indexOf(step))
  const last = step === 'you'

  // Move focus to the new question so keyboard and screen reader users land on it.
  // Only when the stage really changed: comparing against the last stage (not a "first render" flag)
  // keeps the page from jumping down to the form when it loads, including under React's dev
  // StrictMode, which runs every effect twice.
  useEffect(() => {
    const stage = `${step}|${done ? 'done' : ''}`
    if (focusedStage.current === stage) return
    focusedStage.current = stage
    headRef.current?.focus()
  }, [step, done])

  const set = (key, value) => setA((prev) => tidy({ ...prev, [key]: value }))

  const errors = { name: checkName(a.name), reach: checkReach(a.reach) }
  const show = (key) => touched[key] && errors[key]
  const touch = (key) => setTouched((t) => ({ ...t, [key]: true }))

  const submit = async (e) => {
    e.preventDefault()
    if (errors.name || errors.reach) {
      // Show every problem, then put the cursor on the first one
      setTouched({ name: true, reach: true })
      ;(errors.name ? nameRef : reachRef).current?.focus()
      return
    }
    setSending(true)
    const result = await deliver(a)
    setSending(false)
    setDone(result)
  }

  const restart = () => {
    setA(EMPTY)
    setStep('what')
    setDone(null)
    setTouched({ name: false, reach: false })
  }

  // ── The finished brief ───────────────────────────────────────────────────────
  if (done) {
    const first = a.name.trim().split(/\s+/)[0]
    const rows = BRIEF_ROWS.map((r) => ({ ...r, value: labelOf(r.key, a) })).filter((r) => r.value)
    return (
      <Card>
        <motion.div key="done" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
          <h3 ref={headRef} tabIndex={-1} className="text-balance font-display text-2xl font-semibold outline-none sm:text-3xl">
            {first ? `Thanks, ${first}. Here is your brief.` : 'Thanks. Here is your brief.'}
          </h3>

          {rows.length > 0 && (
            <dl className="mt-6 divide-y divide-soil/10 rounded-2xl border border-soil/15 bg-white/60">
              {rows.map((r) => (
                <div key={r.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-3">
                  <dt className="text-sm text-soil/75">{r.label}</dt>
                  <dd className="font-semibold">{r.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {a.note.trim() && (
            <p className="mt-4 rounded-2xl border border-soil/15 bg-white/60 px-4 py-3 text-pretty text-soil/85">
              <span className="text-sm text-soil/75">Your note </span>
              {a.note.trim()}
            </p>
          )}

          <h4 className="mt-7 font-semibold">What we will bring to the first conversation</h4>
          <ul className="mt-3 space-y-2.5 text-soil/85">
            {nextSteps(a).map((line) => (
              <li key={line} className="flex gap-3">
                <Check className="mt-1 size-4 shrink-0 text-moss" aria-hidden />
                <span className="text-pretty">{line}</span>
              </li>
            ))}
          </ul>

          <p className="mt-6 text-pretty text-sm text-soil/75">
            {done.sent
              ? 'Your answers are on their way to us.'
              : 'This is a demo, so nothing was sent. This is the brief we would read before our first call.'}
          </p>
          <button type="button" onClick={restart} className={`${QUIET} -ml-4 mt-2`}>
            <RotateCcw className="size-4" aria-hidden /> Start again
          </button>
        </motion.div>
      </Card>
    )
  }

  // ── The question ─────────────────────────────────────────────────────────────
  const answered = path.slice(0, index).filter((id) => a[id])
  const opts = optionsFor(step, a)

  return (
    <Card>
      <p className="text-sm text-soil/75">
        Step {index + 1} of {path.length}
      </p>
      <div aria-hidden className="mt-2 h-1 overflow-hidden rounded-full bg-soil/10">
        <div
          className="h-full origin-left rounded-full bg-clay-deep transition-transform duration-300"
          style={{ transform: `scaleX(${(index + 1) / path.length})` }}
        />
      </div>

      {answered.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {answered.map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => setStep(id)}
                aria-label={`Change your answer: ${labelOf(id, a)}`}
                className="inline-flex min-h-11 items-center rounded-full border border-soil/20 bg-white/60 px-3.5 text-sm text-soil transition-colors hover:border-clay-deep hover:text-clay-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay-deep md:min-h-10"
              >
                {labelOf(id, a)}
              </button>
            </li>
          ))}
        </ul>
      )}

      <motion.div key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="mt-6">
        <h3 ref={headRef} id="contact-q" tabIndex={-1} className="text-balance font-display text-2xl font-semibold outline-none sm:text-3xl">
          {titleFor(step, a)}
        </h3>

        {last ? (
          <form onSubmit={submit} noValidate className="mt-5 space-y-4">
            <div>
              <label htmlFor="contact-name" className="block text-sm font-medium text-soil">
                Name <span className="font-normal text-soil/75">(required)</span>
              </label>
              <input
                id="contact-name"
                ref={nameRef}
                type="text"
                autoComplete="name"
                required
                aria-required="true"
                aria-invalid={show('name') ? 'true' : undefined}
                aria-describedby={show('name') ? 'contact-name-err' : undefined}
                value={a.name}
                onChange={(e) => set('name', e.target.value)}
                onBlur={() => touch('name')}
                className={`${FIELD_BASE} h-11 ${show('name') ? FIELD_BAD : FIELD_OK}`}
              />
              {show('name') && (
                <p id="contact-name-err" className="mt-1.5 text-sm font-medium text-critical-ink">
                  {errors.name}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="contact-reach" className="block text-sm font-medium text-soil">
                Best way to reach you <span className="font-normal text-soil/75">(required)</span>
              </label>
              <input
                id="contact-reach"
                ref={reachRef}
                type="text"
                autoComplete="email"
                required
                aria-required="true"
                aria-invalid={show('reach') ? 'true' : undefined}
                aria-describedby={show('reach') ? 'contact-reach-err' : undefined}
                value={a.reach}
                onChange={(e) => set('reach', e.target.value)}
                onBlur={() => touch('reach')}
                placeholder="Email, phone or a link"
                className={`${FIELD_BASE} h-11 ${show('reach') ? FIELD_BAD : FIELD_OK}`}
              />
              {show('reach') && (
                <p id="contact-reach-err" className="mt-1.5 text-sm font-medium text-critical-ink">
                  {errors.reach}
                </p>
              )}
            </div>
            <label className="block text-sm font-medium text-soil">
              {a.what === 'explore' ? 'Your question' : 'Anything we should know?'}{' '}
              <span className="font-normal text-soil/75">(optional)</span>
              <textarea
                rows={3}
                value={a.note}
                onChange={(e) => set('note', e.target.value)}
                className={`${FIELD} py-2.5`}
              />
            </label>
            <p className="text-pretty text-sm text-soil/75">
              In this demo your answers stay in this browser tab and nothing is sent. Please keep anything private out of it.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button type="submit" disabled={sending} className={PRIMARY}>
                {sending ? 'Sending' : 'Send my answers'}
              </button>
              <BackButton index={index} path={path} setStep={setStep} />
            </div>
          </form>
        ) : (
          <>
            <p className="mt-2 text-sm text-soil/75">{QUESTIONS[step].hint}</p>
            <div role="radiogroup" aria-labelledby="contact-q" className="mt-5 grid gap-2 sm:grid-cols-2">
              {opts.map((o) => (
                <label
                  key={o.value}
                  className="flex min-h-11 cursor-pointer items-center rounded-xl border border-soil/20 bg-white px-4 py-2.5 text-left font-medium text-bark transition-[background-color,border-color,color,scale] duration-200 hover:border-clay-deep active:scale-[0.98] has-[:checked]:border-clay-deep has-[:checked]:bg-clay-deep has-[:checked]:text-bone has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-clay-deep"
                >
                  <input
                    type="radio"
                    name={step}
                    value={o.value}
                    checked={a[step] === o.value}
                    onChange={() => set(step, o.value)}
                    className="sr-only"
                  />
                  {o.label}
                </label>
              ))}
            </div>

            {step === 'what' && a.what === 'other' && (
              <label className="mt-4 block text-sm font-medium text-soil">
                What is it? <span className="font-normal text-soil/75">(optional)</span>
                <input
                  type="text"
                  value={a.whatOther}
                  onChange={(e) => set('whatOther', e.target.value)}
                  placeholder="For example, a packaging line"
                  className={`${FIELD} h-11`}
                />
              </label>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <button type="button" disabled={!a[step]} onClick={() => setStep(nextStepAfter(step, a))} className={PRIMARY}>
                Continue <ArrowRight className="size-4" aria-hidden />
              </button>
              <BackButton index={index} path={path} setStep={setStep} />
            </div>
          </>
        )}
      </motion.div>
    </Card>
  )
}

function BackButton({ index, path, setStep }) {
  if (index === 0) return null
  return (
    <button type="button" onClick={() => setStep(path[index - 1])} className={QUIET}>
      <ArrowLeft className="size-4" aria-hidden /> Back
    </button>
  )
}

function Card({ children }) {
  return <div className="rounded-3xl border border-soil/15 bg-white/70 p-6 shadow-sm sm:p-8">{children}</div>
}

// The whole section: heading and reassurance on the left, the form on the right
export function ContactSection() {
  return (
    <section id="contact" aria-labelledby="contact-title" className="scroll-mt-6 px-6 pb-16 pt-4 sm:pb-24 sm:pt-8">
      <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
        <motion.div {...fadeUp}>
          <h2 id="contact-title" className="text-balance font-display text-3xl font-semibold sm:text-4xl">
            {CONTACT_INTRO.title}
          </h2>
          <p className="mt-5 max-w-md text-pretty text-lg leading-relaxed text-soil/80">{CONTACT_INTRO.lede}</p>
          <ul className="mt-8 space-y-3 text-soil/85">
            {CONTACT_PROMISES.map((p) => (
              <li key={p} className="flex gap-3">
                <Check className="mt-1 size-4 shrink-0 text-moss" aria-hidden />
                <span className="text-pretty">{p}</span>
              </li>
            ))}
          </ul>
        </motion.div>
        <motion.div {...fadeUp}>
          <ContactForm />
        </motion.div>
      </div>
    </section>
  )
}
