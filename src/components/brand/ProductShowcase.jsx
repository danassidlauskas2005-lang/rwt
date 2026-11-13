import { motion } from 'motion/react'
import { FileDown, Smartphone } from 'lucide-react'
import MachineCard from '../app/MachineCard'
import { StatusPill } from '../ui/Status'
import { initialMachines } from '../../data/mock'

// The preview always shows these built-in sample machines, so it looks the same for every visitor
// (logged in or not) and never depends on the backend.
const SAMPLE_MACHINES = initialMachines.slice(0, 3)

// The "product" content, shared by the home page and the /product page. Edit the copy here.
export const PRODUCT_INTRO = {
  kicker: 'The dashboard',
  title: 'Calm until it matters.',
  body: 'Healthy machines stay quiet. Problems are impossible to miss, with the number, the unit and what to do next.',
}

const AUDIENCES = [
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
]

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.7, ease: 'easeOut' },
}

/**
 * The dashboard preview: status legend plus three live machine cards (display-only, with the graph
 * in its own inset panel). There is no outer frame, so the cards sit straight on the page instead of
 * a box inside a box. It only shows what the dashboard looks like; nothing in it is clickable.
 */
export function ProductPreview() {
  return (
    <motion.div {...fadeUp}>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <StatusPill status="healthy" /> <StatusPill status="warning" /> <StatusPill status="critical" />
        <StatusPill status="repair" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SAMPLE_MACHINES.map((m) => (
          <MachineCard key={m.id} machine={m} live preview />
        ))}
      </div>
    </motion.div>
  )
}

/** The "For engineers / For clients" cards. Sit on a bone background. */
export function Audiences() {
  return (
    <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-2">
      {AUDIENCES.map(({ Icon, who, points }) => (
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
  )
}
