import Wordmark from '../components/brand/Wordmark'
import Button from '../components/ui/Button'

// Unknown addresses used to bounce silently to the landing page. Say what happened instead.
export default function NotFound({ inApp = false }) {
  const body = (
    <div className="mx-auto max-w-md px-6 py-16 text-center">
      <h1 className={inApp ? 'text-2xl font-semibold tracking-tight' : 'font-display text-4xl font-semibold tracking-tight text-bark'}>
        We can’t find that page.
      </h1>
      <p className="mt-3 text-muted">The link may be old, or the address mistyped.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button to="/app" size="lg">
          {inApp ? 'Back to the dashboard' : 'Open the dashboard'}
        </Button>
        {!inApp && (
          <Button to="/" variant="secondary" size="lg">
            Back to the home page
          </Button>
        )}
      </div>
    </div>
  )

  if (inApp) return body
  return (
    <div className="grid min-h-dvh place-items-center bg-bone px-4">
      <div>
        <div className="flex justify-center">
          <Wordmark />
        </div>
        {body}
      </div>
    </div>
  )
}
