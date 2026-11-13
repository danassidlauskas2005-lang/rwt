import { Link } from 'react-router-dom'
import { MotionConfig, motion } from 'motion/react'
import { ArrowLeft } from 'lucide-react'
import Wordmark from '../components/brand/Wordmark'
import SiteFooter from '../components/brand/SiteFooter'
import Figure from '../components/brand/Figure'
import { DEVICE } from '../content/device'

// The "The product" page: the physical device, not the software. Copy lives in content/device.js.
const fadeUp = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, ease: 'easeOut' },
}

const inView = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.7, ease: 'easeOut' },
}

export default function Product() {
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

        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-16 sm:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <motion.div {...fadeUp}>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-clay-ink">{DEVICE.kicker}</p>
              <h1 className="mt-3 text-balance font-display text-4xl font-semibold sm:text-5xl">{DEVICE.title}</h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-soil/75">{DEVICE.lede}</p>
            </motion.div>
            <motion.div {...fadeUp}>
              <Figure
                name={DEVICE.figure}
                surface="bone"
                play
                label={DEVICE.figureLabel}
                className="mx-auto w-full max-w-sm"
              />
            </motion.div>
          </div>

          <ul className="mt-16 grid gap-6 md:grid-cols-3">
            {DEVICE.points.map((p) => (
              <motion.li key={p.title} {...inView} className="rounded-3xl bg-sand p-8">
                <h2 className="font-display text-2xl font-semibold">{p.title}</h2>
                <p className="mt-3 text-lg leading-relaxed text-soil/80">{p.text}</p>
              </motion.li>
            ))}
          </ul>
        </main>

        <SiteFooter />
      </div>
    </MotionConfig>
  )
}
