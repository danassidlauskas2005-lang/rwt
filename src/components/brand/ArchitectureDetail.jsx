import { motion } from 'motion/react'
import {
  ArrowLeftRight,
  ArrowUp,
  Check,
  Cpu,
  Database,
  Mail,
  MessageSquareWarning,
  Monitor,
  Package,
  Plus,
  Radio,
  ShieldCheck,
  Sparkles,
  Thermometer,
  TriangleAlert,
  Wrench,
} from 'lucide-react'
import { ARCH_INTRO, ARCH_SECTIONS } from '../../content/architecture'

// "Under the hood" on /how-it-works. All copy: src/content/architecture.js. Sits on `bg-sand`.
const FLOW_ICONS = { Plus, MessageSquareWarning, Package, Wrench, Radio, Thermometer, Mail }
const NODE_ICONS = { app: Monitor, server: Database, helpers: Sparkles, sensor: Cpu }

const fadeUp = {
  initial: { opacity: 0, y: 10 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.1 },
  transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
}

const BOX = 'rounded-2xl border border-soil/15 bg-bone/60'

function IconChip({ icon: Icon }) {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-soil text-bone">
      <Icon className="size-4" aria-hidden />
    </span>
  )
}

function Card({ icon, title, text, className = '' }) {
  return (
    <div className={`${BOX} p-5 ${className}`}>
      <div className="flex items-start gap-3">
        {icon && <IconChip icon={icon} />}
        <div>
          <h4 className="font-semibold text-bark">{title}</h4>
          <p className="mt-1 text-pretty text-soil/80">{text}</p>
        </div>
      </div>
    </div>
  )
}

// With an odd number of cards the last one spans both columns instead of leaving a hole
const lastSpan = (i, n) => (n % 2 === 1 && i === n - 1 ? 'md:col-span-2' : '')

function Section({ id, title, children }) {
  return (
    <motion.section {...fadeUp} id={id} className="scroll-mt-24 border-t border-soil/15 py-12 first:border-t-0 first:pt-0">
      <h3 className="text-balance font-display text-2xl font-semibold text-bark sm:text-3xl">{title}</h3>
      <div className="mt-6">{children}</div>
    </motion.section>
  )
}

/** The four parts: app, server and outside helpers across the middle, the sensor feeding up from below. */
function Parts({ s }) {
  const by = Object.fromEntries(s.nodes.map((n) => [n.key, n]))
  const node = (k) => <Card icon={NODE_ICONS[k]} title={by[k].title} text={by[k].text} className="h-full" />
  // The arrows only make sense side by side, so they show from the md breakpoint up
  const arrow = (extra = '') => (
    <span aria-hidden className={`hidden place-items-center text-clay-ink md:grid ${extra}`}>
      <ArrowLeftRight className="size-5" />
    </span>
  )
  return (
    <>
      <p className="max-w-prose text-lg text-soil/85">{s.intro}</p>
      <div className="mt-6 grid gap-4 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:gap-3">
        {node('app')}
        {arrow()}
        {node('server')}
        {arrow()}
        {node('helpers')}
        <span aria-hidden className="hidden place-items-center text-clay-ink md:col-start-3 md:grid">
          <ArrowUp className="size-5" />
        </span>
        <div className="md:col-start-3">{node('sensor')}</div>
      </div>
    </>
  )
}

function Cards({ s, icon }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {s.cards.map((c, i) => (
        <Card key={c.title} icon={icon} title={c.title} text={c.text} className={lastSpan(i, s.cards.length)} />
      ))}
    </div>
  )
}

function List({ s }) {
  return (
    <>
      <p className="max-w-prose text-lg text-soil/85">{s.intro}</p>
      <ul className="mt-5 grid gap-3 md:grid-cols-2">
        {s.items.map((it) => (
          <li key={it} className={`${BOX} flex gap-3 p-4`}>
            <Check className="mt-1 size-4 shrink-0 text-moss-ink" aria-hidden />
            <span className="text-pretty text-soil/85">{it}</span>
          </li>
        ))}
      </ul>
      <p className="mt-6 max-w-prose text-pretty rounded-2xl bg-soil p-5 text-lg leading-relaxed text-bone">{s.outro}</p>
    </>
  )
}

function Flows({ s }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {s.flows.map((f, i) => (
        <div key={f.title} className={`${BOX} p-5 ${lastSpan(i, s.flows.length)}`}>
          <div className="flex items-center gap-3">
            <IconChip icon={FLOW_ICONS[f.icon]} />
            <h4 className="text-lg font-semibold text-bark">{f.title}</h4>
          </div>
          <ol className="mt-4 space-y-2.5">
            {f.steps.map((st, j) => (
              <li key={st} className="flex gap-3">
                <span
                  aria-hidden
                  className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-soil/10 text-xs font-semibold tabular-nums text-soil"
                >
                  {j + 1}
                </span>
                <span className="text-pretty text-soil/85">{st}</span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  )
}

function Notes({ s }) {
  return (
    <ul className="space-y-3">
      {s.notes.map((n) => (
        <li key={n} className={`${BOX} flex gap-3 p-4`}>
          <TriangleAlert className="mt-1 size-4 shrink-0 text-clay-ink" aria-hidden />
          <span className="text-pretty text-soil/85">{n}</span>
        </li>
      ))}
    </ul>
  )
}

function body(s) {
  if (s.kind === 'parts') return <Parts s={s} />
  if (s.kind === 'list') return <List s={s} />
  if (s.kind === 'flows') return <Flows s={s} />
  if (s.kind === 'notes') return <Notes s={s} />
  return <Cards s={s} icon={s.id === 'privacy' ? ShieldCheck : Check} />
}

export default function ArchitectureDetail() {
  return (
    <div className="mt-24 border-t border-soil/20 pt-16">
      <motion.p {...fadeUp} className="text-sm font-semibold uppercase tracking-[0.2em] text-clay-ink">
        {ARCH_INTRO.kicker}
      </motion.p>
      <motion.h2 {...fadeUp} className="mt-3 max-w-3xl text-balance font-display text-3xl font-semibold text-bark sm:text-4xl">
        {ARCH_INTRO.title}
      </motion.h2>
      <motion.p {...fadeUp} className="mt-5 max-w-2xl text-pretty text-lg leading-relaxed text-soil/80">
        {ARCH_INTRO.lede}
      </motion.p>

      <nav aria-label="On this page" className="mt-8">
        <ul className="flex flex-wrap gap-2">
          {ARCH_SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="inline-flex min-h-11 items-center rounded-full border border-soil/25 px-3.5 text-sm text-soil transition-colors hover:border-clay-ink hover:text-clay-ink md:min-h-9"
              >
                {s.short ?? s.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-12">
        {ARCH_SECTIONS.map((s) => (
          <Section key={s.id} id={s.id} title={s.title}>
            {body(s)}
          </Section>
        ))}
      </div>
    </div>
  )
}
