import { Link } from 'react-router-dom'
import { LEGAL } from '../../content/legal'

const LINKS = [
  { label: 'Demo notice', to: '/legal#demo' },
  { label: 'Privacy', to: '/legal#privacy' },
  { label: 'Credits', to: '/legal#credits' },
]

/**
 * The legal strip at the bottom of every page and of the app. Copy: src/content/legal.js
 *
 * tone     "dark" on bark, "light" on bone/white (and inside the app).
 * as       use "div" when the strip already sits inside a <footer> (no nested footers).
 * flush    drop the strip's own max-width and side padding, for when it sits inside a container
 *          that already has them.
 * divider  the hairline above the strip; turn off when the surface above already draws one.
 */
export default function SiteFooter({
  tone = 'light',
  as: Tag = 'footer',
  flush = false,
  divider = true,
  className = '',
}) {
  const dark = tone === 'dark'
  const text = dark ? 'text-sand/80' : 'text-soil/75'
  const hover = dark ? 'hover:text-bone' : 'hover:text-bark'
  const line = divider ? (dark ? 'border-t border-sand/15' : 'border-t border-soil/15') : ''
  const focus = dark ? 'focus-visible:outline-clay-light' : 'focus-visible:outline-brand'
  const inner = flush ? '' : 'mx-auto max-w-6xl px-6'

  return (
    <Tag className={`no-print ${line} ${text} ${className}`}>
      <div
        className={`${inner} flex flex-col gap-1 py-4 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between`}
      >
        <p className="text-pretty">
          © {new Date().getFullYear()} {LEGAL.team} · {LEGAL.tagline}
        </p>
        <nav aria-label="Legal" className="-mx-2 flex flex-wrap">
          {LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={`inline-flex min-h-11 items-center rounded-md px-2 underline-offset-4 transition-colors hover:underline ${hover} focus-visible:outline-2 focus-visible:outline-offset-2 ${focus} md:min-h-10`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </Tag>
  )
}
