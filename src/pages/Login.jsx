import { useNavigate, Link } from 'react-router-dom'
import Wordmark from '../components/brand/Wordmark'
import RootLines from '../components/brand/RootLines'
import Button from '../components/ui/Button'
import SiteFooter from '../components/brand/SiteFooter'

// Hackathon login: no real auth yet — submitting goes straight to the dashboard.
export default function Login() {
  const navigate = useNavigate()

  const onSubmit = (e) => {
    e.preventDefault()
    navigate('/app')
  }

  const field =
    'mt-1.5 h-11 w-full rounded-lg border border-line bg-surface px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft'

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link to="/">
          <Wordmark />
        </Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-2xl font-semibold tracking-tight">Log in to Rwt</h1>
          <p className="mt-1 text-sm text-muted">See your machines, alerts and repair reports.</p>
          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <label className="block text-sm font-medium">
              Work email
              <input type="email" autoComplete="email" placeholder="you@company.com" className={field} />
            </label>
            <label className="block text-sm font-medium">
              Password
              <input type="password" autoComplete="current-password" className={field} />
            </label>
            <Button type="submit" size="lg" className="w-full">
              Log in
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-muted">
            Demo build: any details will work, so please don’t type a real password.
          </p>
        </div>
        <SiteFooter as="div" flush tone="light" divider={false} />
      </div>

      <div className="grain relative hidden overflow-hidden bg-bark lg:flex lg:flex-col lg:justify-end lg:p-12">
        <RootLines className="absolute inset-x-0 top-0 h-3/4 w-full opacity-70" />
        <blockquote className="relative max-w-md">
          <p className="font-display text-4xl leading-tight text-bone">Every failure has a root. We listen for it.</p>
          <footer className="mt-4 text-sm text-sand/70">rwt · pronounced “root”</footer>
        </blockquote>
      </div>
    </div>
  )
}
