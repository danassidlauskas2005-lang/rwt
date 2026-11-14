import { Link } from 'react-router-dom'
import { MotionConfig, motion } from 'motion/react'
import { ClipboardCheck, Paperclip, Timer } from 'lucide-react'
import Wordmark from '../components/brand/Wordmark'
import LandingNav from '../components/brand/LandingNav'
import HowItWorksSteps from '../components/brand/HowItWorksSteps'
import SiteFooter from '../components/brand/SiteFooter'
import { ContactSection } from '../components/brand/ContactForm'
import HeroMachine from '../components/brand/HeroMachine'
import RootLines from '../components/brand/RootLines'
import { Audiences, PRODUCT_INTRO, ProductPreview } from '../components/brand/ProductShowcase'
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

// The four steps and their timeline are shared with the /how-it-works page
function HowItWorks() {
  return (
    <section id="how" className="bg-sand px-6 py-20 sm:py-28">
      <div className="mx-auto max-w-5xl">
        <motion.p {...fadeUp} className="text-sm font-semibold uppercase tracking-[0.2em] text-clay-ink">
          How it works
        </motion.p>
        <motion.h2 {...fadeUp} className="mt-3 font-display text-4xl font-semibold text-bark sm:text-5xl">
          From symptom to root cause.
        </motion.h2>

        <HowItWorksSteps />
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

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-bone text-bark">
        {/* Hero */}
        {/* No overflow-hidden: the hero machine's roots hang below the hero into the next section */}
        <header className="grain relative bg-bark text-bone">
          <LandingNav />

          <div className="relative mx-auto grid max-w-6xl items-end gap-4 px-6 pt-10 lg:grid-cols-2 lg:gap-10 lg:pt-14">
            <div className="relative z-10 pb-4 lg:pb-32">
              <motion.h1
                {...fadeUp}
                className="font-display text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl"
              >
                Get to the <span className="text-clay">rwt.</span>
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
                { Icon: Paperclip, big: 'Modular', text: 'Fitted during routine downtime if it needs a connection, or fed by the sensors you already have.' },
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
        <section className="px-6 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <motion.div {...fadeUp} className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-clay-ink">{PRODUCT_INTRO.kicker}</p>
              <h2 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">{PRODUCT_INTRO.title}</h2>
              <p className="mt-4 text-lg leading-relaxed text-soil/75">{PRODUCT_INTRO.body}</p>
            </motion.div>
            <div className="mt-12">
              <ProductPreview />
            </div>
          </div>
        </section>

        {/* Audiences */}
        <section className="px-6 pb-20 sm:pb-28">
          <Audiences />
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
