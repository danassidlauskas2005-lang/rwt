import { useRef } from 'react'
import { motion, useScroll, useSpring } from 'motion/react'
import { BellRing, Paperclip, Radio, Sprout } from 'lucide-react'
import Figure from './Figure'

// The four steps, shared by the home page section (#how) and the /how-it-works page.
// Each step pairs with a Hairline isometric figure (DESIGN.md §9). Edit the copy here.
const STEPS = [
  { Icon: Paperclip, title: 'Clip on', figure: 'Router', text: 'A small sensor clips onto a pump, motor or gearbox and starts sending. No wiring, no downtime to install.' },
  { Icon: Radio, title: 'Listen', figure: 'Terrain', text: 'It streams vibration and temperature around the clock, learning what “normal” looks like for that machine.' },
  { Icon: BellRing, title: 'Alert', figure: 'Relay', text: 'When readings drift past a worrying level, Rwt raises a warning and routes it to the right engineer.' },
  { Icon: Sprout, title: 'Repair & learn', figure: 'Settle', text: 'The engineer logs what they found and the root cause. Every repair makes the next warning smarter.' },
]

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.7, ease: 'easeOut' },
}

/** The vertical timeline: a root that grows as you scroll, with one node per step. Sits on `bg-sand`. */
export default function HowItWorksSteps() {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 75%', 'end 60%'] })
  const grow = useSpring(scrollYProgress, { stiffness: 80, damping: 20 })

  return (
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
  )
}
