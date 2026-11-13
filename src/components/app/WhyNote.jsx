import { Lightbulb } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useData } from '../../data/store'
import { APP_NOTES } from '../../content/method'

/**
 * A small "Why we built it this way" callout, shown only when Design notes
 * are switched on in the top bar. Great for walking judges through the app.
 * Text lives in src/content/method.js → APP_NOTES.
 */
export default function WhyNote({ id, method, className = '' }) {
  const { showNotes } = useData()
  if (!showNotes || !APP_NOTES[id]) return null
  return (
    <aside className={`no-print flex gap-3 rounded-lg border border-dashed border-stone-300 bg-stone-50 px-4 py-3 text-sm text-stone-700 ${className}`}>
      <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
      <p>
        <span className="font-semibold text-ink">Why: </span>
        {APP_NOTES[id]}
        {method && (
          <>
            {' '}
            <Link to={`/method#${method}`} className="font-medium text-brand underline-offset-2 hover:underline">
              Our method →
            </Link>
          </>
        )}
      </p>
    </aside>
  )
}
