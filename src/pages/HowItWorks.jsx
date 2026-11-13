import { Link } from 'react-router-dom'
import { MotionConfig, motion } from 'motion/react'
import { ArrowLeft } from 'lucide-react'
import Wordmark from '../components/brand/Wordmark'
import SiteFooter from '../components/brand/SiteFooter'
import HowItWorksSteps from '../components/brand/HowItWorksSteps'

// The "About → How it works" page. The four steps live in components/brand/HowItWorksSteps.jsx,
// which the home page section uses too.
const fadeUp = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, ease: 'easeOut' },
}

export default function HowItWorks() {
  return (
    <MotionConfig reducedMotion="user">
      {/* Sand throughout: the isometric figures are drawn to match it */}
      <div className="flex min-h-dvh flex-col bg-sand text-bark">
        <nav aria-label="Main" className="sticky top-0 z-20 border-b border-soil/10 bg-sand/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link to="/" aria-label="Rwt home">
              <Wordmark />
            </Link>
            <div className="flex items-center gap-5 text-sm">
              <Link to="/" className="hidden items-center gap-1 text-soil/70 hover:text-bark sm:inline-flex">
                <ArrowLeft className="size-4" aria-hidden /> Home
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-11 items-center rounded-[10px] bg-clay-deep px-4 font-semibold text-bone transition-[filter,scale] hover:brightness-110 active:scale-[0.96]"
              >
                Open the demo
              </Link>
            </div>
          </div>
        </nav>

        <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16 sm:py-24">
          <motion.p {...fadeUp} className="text-sm font-semibold uppercase tracking-[0.2em] text-clay-ink">
            How it works
          </motion.p>
          <motion.h1 {...fadeUp} className="mt-3 text-balance font-display text-4xl font-semibold text-bark sm:text-5xl">
            From symptom to root cause.
          </motion.h1>
          <HowItWorksSteps />
        </main>

        <SiteFooter />
      </div>
    </MotionConfig>
  )
}
