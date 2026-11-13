import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { MotionConfig, motion } from 'motion/react'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import Wordmark from '../components/brand/Wordmark'
import SiteFooter from '../components/brand/SiteFooter'
import {
  CREDITS,
  CREDITS_INTRO,
  LEGAL,
  LEGAL_INTRO,
  LEGAL_SECTIONS,
  WHO_TO_BLAME,
} from '../content/legal'

// /legal: the demo notice, privacy and credits the footers link to. All copy: src/content/legal.js
const fadeUp = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, ease: 'easeOut' },
}

function Section({ id, title, children }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-soil/15 py-10 first:border-t-0 first:pt-0">
      <h2 className="text-balance font-display text-2xl font-semibold sm:text-3xl">{title}</h2>
      <div className="mt-4 max-w-prose space-y-3 text-pretty text-lg leading-relaxed text-soil/85">{children}</div>
    </section>
  )
}

export default function Legal() {
  const { hash } = useLocation()

  // Footer links land on /legal#privacy and friends: scroll to the section once the page is there.
  // (Returns nothing from the effect on purpose; a stray return value breaks React's cleanup.)
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0)
      return
    }
    document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash])

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col bg-bone text-bark">
        <nav aria-label="Main" className="sticky top-0 z-20 border-b border-soil/10 bg-bone/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link to="/" aria-label="Rwt home">
              <Wordmark />
            </Link>
            <div className="flex items-center gap-5 text-sm">
              <Link to="/" className="hidden items-center gap-1 text-soil/75 hover:text-bark sm:inline-flex">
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

        <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16 sm:py-24">
          <motion.header {...fadeUp} className="mb-12">
            <h1 className="text-balance font-display text-4xl font-semibold sm:text-5xl">{LEGAL_INTRO.title}</h1>
            <p className="mt-5 max-w-prose text-pretty text-lg leading-relaxed text-soil/85">{LEGAL_INTRO.lede}</p>
            <p className="mt-3 text-sm text-soil/75">Last updated {LEGAL.updated}.</p>
          </motion.header>

          {LEGAL_SECTIONS.map((s) => (
            <Section key={s.id} id={s.id} title={s.title}>
              {s.items.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </Section>
          ))}

          <Section id="credits" title="Credits, with thanks.">
            <p>{CREDITS_INTRO}</p>
            <ul className="!mt-5 divide-y divide-soil/10 rounded-xl bg-white/60 shadow-card">
              {CREDITS.map((c) => (
                <li key={c.name}>
                  <a
                    href={c.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex min-h-11 flex-col justify-center gap-0.5 px-4 py-2.5 text-base hover:bg-sand/50 focus-visible:bg-sand/50 focus-visible:outline-none sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      {c.name}
                      <ExternalLink className="size-3.5 shrink-0 text-soil/60" aria-hidden />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </span>
                    <span className="text-sm text-soil/75">{c.license}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="contact" title={WHO_TO_BLAME.title}>
            <p>
              © {new Date().getFullYear()} {LEGAL.team}.
            </p>
            {WHO_TO_BLAME.items.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {LEGAL.contact && (
              <p>
                Questions, complaints or a really good pun:{' '}
                <span className="font-semibold text-bark">{LEGAL.contact}</span>
              </p>
            )}
          </Section>
        </main>

        <SiteFooter />
      </div>
    </MotionConfig>
  )
}
