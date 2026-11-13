import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { MotionConfig, motion, useScroll, useSpring } from 'motion/react'
import { BellRing, ClipboardCheck, FileDown, Paperclip, Radio, Smartphone, Sprout, Timer } from 'lucide-react'
import Wordmark from '../components/brand/Wordmark'
import LandingNav from '../components/brand/LandingNav'
import SiteFooter from '../components/brand/SiteFooter'
import { ContactSection } from '../components/brand/ContactForm'
import HeroMachine from '../components/brand/HeroMachine'
import RootLines from '../components/brand/RootLines'
import Figure from '../components/brand/Figure'
import MachineCard from '../components/app/MachineCard'
import { StatusPill } from '../components/ui/Status'
import { useData } from '../data/store'

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.7, ease: 'easeOut' },
}

function SectionWave({ from, to, flip = false }) {
  return (
    <div className={to} aria-hidden>
      <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className={`block h-12 w-full sm:h-20 ${flip ? 'rotate-180' : ''}`}>
        <path
          d="M0 0h1440v34c-120 22-260 40-420 26C860 46 760 10 600 18 440 26 330 64 180 60 100 58 40 46 0 38Z"
          className={from}
          fill="currentColor"
        />
      </svg>
    </div>
  )
}

// One button style for the whole landing page: Apple-like 10px corners, gentle press
const BTN_BASE =
  'inline-flex items-center justify-center rounded-[10px] bg-clay-deep font-semibold text-bone transition duration-200 hover:brightness-110 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay'

const HERO_BTN = `${BTN_BASE} px-6 py-3`
const NAV_BTN = `${BTN_BASE} px-4 py-2 text-sm`

// Each step pairs with a Hairline isometric figure (DESIGN.md §9)
const STEPS = [
  { Icon: Paperclip, title: 'Clip on', figure: 'Router', text: 'A small sensor clips onto a pump, motor or gearbox and starts sending. No wiring, no downtime to install.' },
  { Icon: Radio, title: 'Listen', figure: 'Terrain', text: 'It streams vibration and temperature around the clock, learning what “normal” looks like for that machine.' },
  { Icon: BellRing, title: 'Alert', figure: 'Relay', text: 'When readings drift past a worrying level, Rwt raises a warning and routes it to the right engineer.' },
  { Icon: Sprout, title: 'Repair & learn', figure: 'Settle', text: 'The engineer logs what they found and the root cause. Every repair makes the next warning smarter.' },
]

function HowItWorks() {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 75%', 'end 60%'] })
  const grow = useSpring(scrollYProgress, { stiffness: 80, damping: 20 })

  return (
    <section id="how" className="bg-sand px-6 py-20 sm:py-28">
      <div className="mx-auto max-w-5xl">
        <motion.p {...fadeUp} className="text-sm font-semibold uppercase tracking-[0.2em] text-clay-ink">
          How it works
        </motion.p>
        <motion.h2 {...fadeUp} className="mt-3 font-display text-4xl font-semibold text-bark sm:text-5xl">
          From symptom to root cause.
        </motion.h2>

        <div ref={ref} className="relative mt-14 pl-12 sm:pl-16">
          {/* The growing root */}
          <div className="absolute bottom-2 left-[19px] top-2 w-0.5 bg-soil/15 sm:left-[23px]" />
          <motion.div
            style={{ scaleY: grow }}
            className="absolute bottom-2 left-[19px] top-2 w-0.5 origin-top bg-gradient-to-b from-clay to-moss sm:left-[23px]"
          />
          <ol className="space-y-14">
            {STEPS.map(({ Icon, title, text, figure }, i) => (
              <motion.li key={title} {...fadeUp} className="relative grid items-center gap-6 md:grid-cols-[1fr_280px]">
                <span className="absolute -left-12 top-0 grid size-10 place-items-center rounded-full border-2 border-sand bg-soil text-bone sm:-left-16 sm:size-12">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div>
                  <span className="text-sm font-semibold text-moss">0{i + 1}</span>
                  <h3 className="font-display text-2xl font-semibold text-bark sm:text-3xl">{title}</h3>
                  <p className="mt-2 max-w-xl text-lg leading-relaxed text-soil/80">{text}</p>
                </div>
                <Figure name={figure} surface="sand" play label={`${title}: illustration`} className="w-full max-w-[280px]" />
              </motion.li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

export default function Landing() {
  const { machines } = useData()
  // The hero features the most urgent machine on the dashboard
  const featured =
    machines.find((m) => m.status === 'critical') ??
    machines.find((m) => m.status === 'warning' || m.status === 'repair') ??
    machines[0]
  const peek = machines.slice(0, 3)

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-bone text-bark">
        {/* Hero */}
        {/* No overflow-hidden: the hero machine's roots hang below the hero into the next section */}
        <header className="grain relative bg-bark text-bone">
          <LandingNav buttonClass={NAV_BTN} />

          <div className="relative mx-auto grid max-w-6xl items-end gap-4 px-6 pt-10 lg:grid-cols-2 lg:gap-10 lg:pt-14">
            <div className="relative z-10 pb-4 lg:pb-32">
              <motion.h1
                {...fadeUp}
                className="font-display text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl"
              >
                Get to the <span className="text-clay">root.</span>
              </motion.h1>
              <motion.p {...fadeUp} className="mt-6 max-w-lg text-lg leading-relaxed text-sand/85">
                A clip-on sensor that listens to your machines, warns you before they fail, and helps engineers
                record what really went wrong.
              </motion.p>
              <motion.div {...fadeUp} className="mt-10 flex flex-wrap gap-3">
                <a href="#how" className={HERO_BTN}>
                  See how it works
                </a>
                <Link to="/login" className={HERO_BTN}>
                  Open the dashboard
                </Link>
              </motion.div>
            </div>

            {/* One detailed machine standing on the hero's bottom edge; its roots spill into the next section */}
            <HeroMachine machine={featured} fleet={machines} className="mx-auto w-full max-w-[460px] lg:max-w-none" />
          </div>

          {/* The ground: a faint lit edge along the bottom of the hero */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-sand/25" aria-hidden />
        </header>

        {/* The problem — sits above the roots (z-10) so its text stays readable */}
        <section className="relative z-10 px-6 py-16 sm:py-24">
          {/* Shade just under the ground edge, so the roots look like they go into the earth */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-bark/15 to-transparent" aria-hidden />
          <div className="mx-auto max-w-6xl">
            <motion.h2 {...fadeUp} className="max-w-3xl font-display text-4xl font-semibold leading-tight sm:text-5xl">
              Machines whisper before they break. Most of the time, nobody is listening.
            </motion.h2>
            <div className="mt-14 grid gap-8 sm:grid-cols-3">
              {[
                { Icon: Paperclip, big: '1 clip', text: 'No wiring or shutdown to install. It fits on the part you are worried about.' },
                { Icon: Timer, big: '24 / 7', text: 'Continuous readings, not a monthly walk-round with a clipboard.' },
                { Icon: ClipboardCheck, big: '< 1 min', text: 'For an engineer to log a repair and its root cause from their phone.' },
              ].map(({ Icon, big, text }) => (
                <motion.div key={big} {...fadeUp} className="border-t border-soil/20 pt-6">
                  <Icon className="size-6 text-moss" aria-hidden />
                  <div className="mt-4 font-display text-5xl font-semibold text-soil">{big}</div>
                  <p className="mt-3 text-lg leading-relaxed text-soil/75">{text}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <SectionWave from="text-bone" to="bg-sand" />
        <HowItWorks />
        <SectionWave from="text-sand" to="bg-bone" />

        {/* Product peek — the real app components */}
        <section id="product" className="scroll-mt-6 px-6 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <motion.div {...fadeUp} className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-clay-ink">The dashboard</p>
              <h2 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">Calm until it matters.</h2>
              <p className="mt-4 text-lg leading-relaxed text-soil/75">
                Healthy machines stay quiet. Problems are impossible to miss, with the number, the unit and what to
                do next.
              </p>
            </motion.div>
            <motion.div
              {...fadeUp}
              className="mt-12 rounded-3xl border border-soil/10 bg-bg p-4 shadow-2xl shadow-soil/10 sm:p-8"
            >
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <StatusPill status="healthy" /> <StatusPill status="warning" /> <StatusPill status="critical" />
                <StatusPill status="repair" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {peek.map((m) => (
                  <MachineCard key={m.id} machine={m} live />
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        {/* Audiences */}
        <section className="px-6 pb-20 sm:pb-28">
          <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-2">
            {[
              {
                Icon: Smartphone,
                who: 'For engineers',
                points: ['Know which machine needs you, and why', 'Log a repair one-handed on your phone', 'See the full history before you arrive'],
              },
              {
                Icon: FileDown,
                who: 'For clients',
                points: ['Every machine’s health on one screen', 'Clear, exportable repair reports', 'Spot repeat root causes across the site'],
              },
            ].map(({ Icon, who, points }) => (
              <motion.div key={who} {...fadeUp} className="rounded-3xl bg-sand p-8 sm:p-10">
                <Icon className="size-7 text-clay" aria-hidden />
                <h3 className="mt-4 font-display text-3xl font-semibold">{who}</h3>
                <ul className="mt-5 space-y-3 text-lg text-soil/80">
                  {points.map((p) => (
                    <li key={p} className="flex gap-3">
                      <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-moss" />
                      {p}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Contact: a short, adaptive form instead of an email address (src/content/contact.js) */}
        <ContactSection />

        <SectionWave from="text-bone" to="bg-bark" />
        {/* Closing band: the hero line again, with the roots running behind it */}
        <footer className="grain relative overflow-hidden bg-bark px-6 pb-12 pt-6 text-sand/70">
          <RootLines cover rootOpacity={0.3} className="pointer-events-none absolute inset-0 h-full w-full" />
          <div className="relative z-10 mx-auto max-w-6xl">
            <div className="mx-auto max-w-2xl py-12 text-center sm:py-16">
              <h2 className="font-display text-5xl font-semibold leading-[1.05] tracking-tight text-bone sm:text-6xl">
                Get to the <span className="text-clay-light">rwt.</span>
              </h2>
              <p className="mx-auto mt-4 max-w-md text-lg text-sand/85">See your fleet, and what really went wrong.</p>
              <Link to="/login" className={`${HERO_BTN} mt-8`}>
                Open the dashboard
              </Link>
            </div>
            <div className="pt-2">
              <Wordmark tone="light" />
            </div>
            <SiteFooter as="div" flush tone="dark" className="mt-6" />
          </div>
        </footer>
      </div>
    </MotionConfig>
  )
}
