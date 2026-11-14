import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { MotionConfig, motion } from 'motion/react'
import { ArrowLeft, Check } from 'lucide-react'
import Wordmark from '../components/brand/Wordmark'
import Figure from '../components/brand/Figure'
import { METHOD_INTRO, METHOD_SECTIONS } from '../content/method'
import SiteFooter from '../components/brand/SiteFooter'

// "How we built it": the place to explain choices and method.
// All copy comes from src/content/method.js.
const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.25 },
  transition: { duration: 0.7, ease: 'easeOut' },
}

export default function Method() {
  const { hash } = useLocation()

  // Support /method#detection links from the landing page
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0)
      return
    }
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [hash])

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-bone text-bark">
        <nav className="sticky top-0 z-20 border-b border-soil/10 bg-bone/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link to="/" aria-label="Rwt home"><Wordmark /></Link>
            <div className="flex items-center gap-5 text-sm">
              <Link to="/" className="hidden items-center gap-1 text-soil/70 hover:text-bark sm:inline-flex">
                <ArrowLeft className="size-4" aria-hidden /> Home
              </Link>
              <Link to="/login" className="rounded-full bg-soil px-4 py-2 font-medium text-bone hover:bg-clay">Log in</Link>
            </div>
          </div>
        </nav>

        <header className="mx-auto max-w-6xl px-6 pb-10 pt-16 sm:pt-24">
          <motion.p {...fadeUp} className="text-sm font-semibold uppercase tracking-[0.2em] text-clay-ink">{METHOD_INTRO.kicker}</motion.p>
          <motion.h1 {...fadeUp} className="mt-3 max-w-3xl text-balance font-display text-5xl font-semibold leading-[1.05] sm:text-6xl">
            {METHOD_INTRO.title}
          </motion.h1>
          <motion.p {...fadeUp} className="mt-6 max-w-2xl text-lg leading-relaxed text-soil/80">{METHOD_INTRO.lede}</motion.p>

          {/* Contents */}
          <motion.ol {...fadeUp} className="mt-10 flex flex-wrap gap-2">
            {METHOD_SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="inline-block rounded-full border border-soil/20 px-3.5 py-1.5 text-sm text-soil hover:border-clay hover:text-clay">
                  {s.short ?? s.title}
                </a>
              </li>
            ))}
          </motion.ol>
        </header>

        {METHOD_SECTIONS.map((s, i) => {
          const tinted = i % 2 === 1
          const surface = tinted ? 'sand' : 'bone'
          return (
            <section key={s.id} id={s.id} className={`scroll-mt-20 px-6 py-16 sm:py-24 ${tinted ? 'bg-sand' : ''}`}>
              <div className={`mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2 lg:gap-16`}>
                <motion.div {...fadeUp} className={tinted ? 'lg:order-2' : ''}>
                  {s.kicker && <p className="text-sm font-semibold text-moss-ink">{s.kicker}</p>}
                  <h2 className="mt-2 text-balance font-display text-3xl font-semibold sm:text-4xl">{s.title}</h2>
                  {s.body?.length > 0 && (
                    <div className="mt-5 space-y-4 text-pretty text-lg leading-relaxed text-soil/80">
                      {s.body.map((p, j) => <p key={j}>{p}</p>)}
                    </div>
                  )}

                  {s.points?.length > 0 && (
                    <ul className="mt-6 space-y-3 text-lg leading-relaxed text-soil/80">
                      {s.points.map((p) => (
                        <li key={p} className="flex gap-3">
                          <Check className="mt-1.5 size-4 shrink-0 text-moss-ink" aria-hidden />
                          <span className="text-pretty">{p}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {s.decisions?.length > 0 && (
                    <dl className={`${s.body?.length ? 'mt-8' : 'mt-6'} space-y-3`}>
                      {s.decisions.map((d) => (
                        <div key={d.choice} className="rounded-2xl border border-soil/15 bg-bone/60 p-4">
                          <dt className="flex items-center gap-2 font-semibold">
                            <Check className="size-4 text-moss" aria-hidden /> {d.choice}
                          </dt>
                          <dd className="mt-1 pl-6 text-soil/75">{d.why}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </motion.div>
                <motion.div {...fadeUp}>
                  <Figure name={s.figure} surface={surface} play label={`${s.title}: illustration`} className="mx-auto w-full max-w-lg" />
                </motion.div>
              </div>
            </section>
          )
        })}

        {/* Closing band */}
        <section className="grain bg-bark px-6 py-12 text-bone sm:py-16">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <Wordmark tone="light" />
              <Link to="/login" className="rounded-full bg-clay-deep px-6 py-3 font-semibold text-bone hover:bg-bone hover:text-bark">
                Try the dashboard
              </Link>
            </div>
            <SiteFooter as="div" flush tone="dark" className="mt-8" />
          </div>
        </section>
      </div>
    </MotionConfig>
  )
}
