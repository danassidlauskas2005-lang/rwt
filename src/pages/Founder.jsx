import { Link } from 'react-router-dom'
import { MotionConfig, motion } from 'motion/react'
import { ArrowLeft } from 'lucide-react'
import Wordmark from '../components/brand/Wordmark'
import SiteFooter from '../components/brand/SiteFooter'
import { FOUNDER } from '../content/founder'

// The "About → Founder" page. All copy comes from src/content/founder.js.
const fadeUp = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, ease: 'easeOut' },
}

const initials = FOUNDER.name
  .split(' ')
  .map((w) => w[0])
  .slice(0, 2)
  .join('')
  .toUpperCase()

export default function Founder() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col bg-bone text-bark">
        <nav aria-label="Main" className="sticky top-0 z-20 border-b border-soil/10 bg-bone/90 backdrop-blur">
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

        <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-16 sm:py-24">
          <motion.div {...fadeUp} className="grid items-center gap-8 sm:grid-cols-[auto_1fr] sm:gap-12">
            {FOUNDER.photo ? (
              <img
                src={FOUNDER.photo}
                alt={FOUNDER.name}
                className="size-32 rounded-full border border-clay-deep/50 object-cover sm:size-44"
              />
            ) : (
              <div
                aria-hidden
                className="grid size-32 place-items-center rounded-full border border-clay-deep/50 bg-sand font-display text-5xl font-semibold text-soil sm:size-44 sm:text-6xl"
              >
                {initials}
              </div>
            )}
            <div>
              <h1 className="text-balance font-display text-4xl font-semibold sm:text-5xl">{FOUNDER.heading}</h1>
              <div className="mt-5 max-w-prose space-y-3 text-pretty text-lg leading-relaxed text-soil/80">
                {FOUNDER.story.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              <p className="mt-6 font-semibold">
                {FOUNDER.name}
                <span className="font-normal text-soil/70"> · {FOUNDER.role}</span>
              </p>
            </div>
          </motion.div>
        </main>

        <SiteFooter />
      </div>
    </MotionConfig>
  )
}
