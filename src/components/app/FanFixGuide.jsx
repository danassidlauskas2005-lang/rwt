import { useState } from 'react'
import { CheckCircle2, ChevronLeft, ChevronRight, ShieldAlert, X } from 'lucide-react'
import Button from '../ui/Button'

// Step-by-step "fan not working" guide. The drawing highlights the part each step is about.
// Order: safe and cheap first (DESIGN: field engineers, one thumb). Same order the AI uses (diagnose SYSTEM prompt).

const STEPS = [
  {
    part: 'isolator',
    title: 'Switch off and lock out',
    text: 'Turn the isolator on the control box to OFF and lock it. Also switch the fan off in Rwt and turn Auto off: Rwt can start the fan remotely, so it must not be able to start while your hands are near it.',
    safety: true,
    action: 'lockout',
  },
  {
    part: 'relay',
    title: 'Check the control signal',
    text: 'Before locking out (or with a helper): switch the fan on in Rwt. The control relay should light up and the contactor should click. No light: no control signal reaches the box. Light but no click: relay or wiring.',
  },
  {
    part: 'breaker',
    title: 'Check the breaker and motor overload',
    text: 'Look for a tripped breaker or a popped thermal overload on the motor starter. Reset it once. If it trips again, the motor is overloaded or jammed: do not keep resetting, go on to the next steps.',
  },
  {
    part: 'screen',
    title: 'Clear the inlet screen and duct',
    text: 'Remove chaff, dust, ice, leaves or nests from the inlet screen and the duct into the silo floor. A blocked intake moves no air and makes the motor overheat.',
  },
  {
    part: 'impeller',
    title: 'Turn the impeller by hand',
    text: 'Power still locked off. The impeller should spin freely and coast. Rubbing: it touches the housing. Stiff or grinding: worn bearings. Wobbles or slips on the shaft: tighten the hub set screw.',
  },
  {
    part: 'motor',
    title: 'Check the motor',
    text: 'Motor hums but does not turn: failed start capacitor (single-phase) or a missing phase (three-phase). Hot, burnt smell or no sound at all: call an electrician, the motor may need replacing.',
    safety: true,
  },
  {
    part: 'all',
    title: 'Restore power and test',
    text: 'Remove your lock, turn the isolator ON and switch the fan on in Rwt. Check that air comes out of the roof vent, then mark the fan as working.',
    action: 'fixed',
  },
]

/** Side view of the aeration fan unit. `active` = part id to highlight. */
export function FanUnitDiagram({ active }) {
  const hl = (id) => active === id || active === 'all'
  const stroke = (id) => (hl(id) ? 'var(--color-brand)' : 'var(--color-muted)')
  const fill = (id) => (hl(id) ? 'var(--color-brand-soft)' : 'var(--color-surface)')
  const sw = (id) => (hl(id) ? 2.5 : 1.25)
  const Label = ({ x, y, id, children, anchor = 'middle' }) => (
    <text x={x} y={y} textAnchor={anchor} fontSize="11" fontWeight={hl(id) ? 700 : 500} fill={hl(id) ? 'var(--color-ink)' : 'var(--color-muted)'}>
      {children}
    </text>
  )
  return (
    <svg viewBox="0 0 510 230" className="h-auto w-full" role="img" aria-label="Aeration fan unit: control box, inlet screen, fan with motor and impeller, duct to the silo floor">
      {/* ground */}
      <line x1="0" y1="205" x2="510" y2="205" stroke="var(--color-line)" strokeWidth="2" />

      {/* control box on a post */}
      <line x1="55" y1="150" x2="55" y2="205" stroke="var(--color-line)" strokeWidth="4" />
      <rect x="15" y="30" width="80" height="120" rx="6" fill="var(--color-surface)" stroke="var(--color-muted)" strokeWidth="1.25" />
      <Label x={55} y={22}>Control box</Label>
      {/* isolator: rotary switch */}
      <g>
        <rect x="27" y="40" width="56" height="30" rx="4" fill={fill('isolator')} stroke={stroke('isolator')} strokeWidth={sw('isolator')} />
        <circle cx="55" cy="55" r="9" fill="none" stroke={stroke('isolator')} strokeWidth={sw('isolator')} />
        <line x1="55" y1="55" x2="55" y2="47" stroke={stroke('isolator')} strokeWidth="2.5" strokeLinecap="round" />
      </g>
      {/* breaker + overload */}
      <g>
        <rect x="27" y="76" width="56" height="26" rx="4" fill={fill('breaker')} stroke={stroke('breaker')} strokeWidth={sw('breaker')} />
        {[36, 48, 60, 72].map((x) => (
          <rect key={x} x={x - 3} y="82" width="6" height="14" rx="1" fill={stroke('breaker')} />
        ))}
      </g>
      {/* relay + ESP32 */}
      <g>
        <rect x="27" y="108" width="56" height="34" rx="4" fill={fill('relay')} stroke={stroke('relay')} strokeWidth={sw('relay')} />
        <rect x="34" y="115" width="20" height="20" rx="2" fill="none" stroke={stroke('relay')} strokeWidth="1.25" />
        <circle cx="68" cy="120" r="3.5" fill={hl('relay') ? 'var(--color-healthy)' : 'var(--color-line)'} />
        <rect x="62" y="127" width="14" height="8" rx="1" fill="none" stroke={stroke('relay')} strokeWidth="1.25" />
      </g>
      {/* side labels for the box */}
      <Label x={100} y={59} id="isolator" anchor="start">Isolator</Label>
      <Label x={100} y={93} id="breaker" anchor="start">Breaker / overload</Label>
      <Label x={100} y={129} id="relay" anchor="start">Control relay</Label>

      {/* cable box -> motor */}
      <path d="M95 140 C 150 140, 190 190, 300 176" fill="none" stroke="var(--color-muted)" strokeWidth="2" />

      {/* fan side, shifted right of the box labels */}
      <g transform="translate(70 0)">

      {/* inlet screen */}
      <g>
        <rect x="160" y="88" width="16" height="96" rx="3" fill={fill('screen')} stroke={stroke('screen')} strokeWidth={sw('screen')} />
        {[96, 106, 116, 126, 136, 146, 156, 166, 176].map((y) => (
          <line key={y} x1="160" y1={y} x2="176" y2={y} stroke={stroke('screen')} strokeWidth="1" />
        ))}
        <Label x={168} y={80} id="screen">Inlet screen</Label>
      </g>

      {/* fan housing */}
      <circle cx="240" cy="136" r="58" fill="var(--color-surface)" stroke="var(--color-muted)" strokeWidth="1.5" />
      {/* impeller blades */}
      <g stroke={stroke('impeller')} strokeWidth={sw('impeller')} fill={fill('impeller')}>
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <path key={a} d="M240 136 C 250 120, 268 104, 284 100 C 278 118, 262 132, 240 136 Z" transform={`rotate(${a} 240 136)`} />
        ))}
      </g>
      {/* motor at the hub */}
      <g>
        <rect x="222" y="118" width="36" height="36" rx="6" fill={fill('motor')} stroke={stroke('motor')} strokeWidth={sw('motor')} />
        {[126, 134, 142].map((y) => (
          <line key={y} x1="228" y1={y} x2="252" y2={y} stroke={stroke('motor')} strokeWidth="1" />
        ))}
      </g>
      <Label x={240} y={66} id="impeller">Impeller</Label>
      <Label x={240} y={212} id="motor">Motor (hub)</Label>

      {/* transition duct to the silo aeration floor */}
      <path d="M296 112 L380 122 L380 160 L296 170 Z" fill={fill('duct')} stroke="var(--color-muted)" strokeWidth="1.25" />
      <path d="M392 141 h34 m-8 -6 l8 6 l-8 6" fill="none" stroke="var(--color-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <Label x={392} y={110}>To silo floor</Label>
      </g>
    </svg>
  )
}

export default function FanFixGuide({ fan, onClose, onLockout, onFixed }) {
  const [i, setI] = useState(0)
  const step = STEPS[i]
  return (
    <section id="fan-guide" aria-labelledby="fan-guide-title" className="scroll-mt-6 rounded-xl border border-line bg-surface">
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h3 id="fan-guide-title" className="text-lg font-semibold">Fan not working: fix guide</h3>
          <p className="mt-0.5 text-sm text-muted">
            Step {i + 1} of {STEPS.length}. The drawing shows which part to look at.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the fix guide"
          className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-stone-100 md:size-10"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="rounded-lg bg-stone-50 p-3">
          <FanUnitDiagram active={step.part} />
        </div>

        <div className="flex flex-col">
          <ol className="mb-4 flex flex-wrap gap-1.5" aria-label="Steps">
            {STEPS.map((s, n) => (
              <li key={s.title}>
                <button
                  type="button"
                  onClick={() => setI(n)}
                  aria-current={n === i ? 'step' : undefined}
                  aria-label={`Step ${n + 1}: ${s.title}`}
                  className={`grid size-9 place-items-center rounded-full text-sm font-semibold tabular-nums ${
                    n === i ? 'bg-brand text-white' : n < i ? 'bg-brand-soft text-brand' : 'bg-stone-100 text-muted hover:bg-stone-200'
                  }`}
                >
                  {n + 1}
                </button>
              </li>
            ))}
          </ol>

          <h4 className="text-base font-semibold">{step.title}</h4>
          {step.safety && (
            <p className="mt-2 flex gap-2 rounded-lg bg-critical-soft px-3 py-2 text-sm text-critical-ink">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              Mains voltage and rotating parts. If you are not qualified, stop here and call an electrician.
            </p>
          )}
          <p className="mt-2 text-sm leading-relaxed text-stone-700">{step.text}</p>

          {step.action === 'lockout' && (
            <Button
              variant="secondary"
              size="sm"
              className="mt-3 self-start"
              onClick={onLockout}
              disabled={!fan?.desired_on && !fan?.auto_mode}
            >
              {fan?.desired_on || fan?.auto_mode ? 'Switch fan and Auto off in Rwt' : 'Fan and Auto are off in Rwt'}
            </Button>
          )}
          {step.action === 'fixed' && fan?.fault && (
            <Button size="sm" className="mt-3 self-start" onClick={onFixed}>
              <CheckCircle2 className="size-4" aria-hidden /> The fan works again
            </Button>
          )}

          <div className="mt-auto flex gap-2 pt-5">
            <Button variant="secondary" size="sm" onClick={() => setI((n) => n - 1)} disabled={i === 0}>
              <ChevronLeft className="size-4" aria-hidden /> Back
            </Button>
            <Button size="sm" onClick={() => setI((n) => n + 1)} disabled={i === STEPS.length - 1}>
              Next <ChevronRight className="size-4" aria-hidden />
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
