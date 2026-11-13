import * as Hairline from '@lucasmarkes/hairline/react'

// Isometric line figures from Hairline (MIT, github.com/lucasmarkes/hairline),
// themed per surface via the .hl-* classes in index.css.
// Usage: <Figure name="Relay" surface="sand" play label="An alert routed to an engineer" />
// Figures fill their parent's width at a 5:4 ratio, so size them with the wrapper's width.
const DARK = new Set(['bark'])

export default function Figure({ name, surface = 'bone', intensity = 0.6, play = false, label, className = '' }) {
  const Component = Hairline[name]
  if (!Component) return null
  return (
    <div className={`hl-${surface} ${className}`}>
      <Component
        theme={DARK.has(surface) ? 'dark' : 'light'}
        intensity={intensity}
        play={play}
        aria-label={label}
      />
    </div>
  )
}
