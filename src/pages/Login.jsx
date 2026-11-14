import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Info } from 'lucide-react'
import Wordmark from '../components/brand/Wordmark'
import RootLines from '../components/brand/RootLines'
import Button from '../components/ui/Button'
import SiteFooter from '../components/brand/SiteFooter'
import { useAuth } from '../data/auth'

// Supabase Auth: email + password. One screen for both log in and sign up.
export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, signIn, signUp } = useAuth()
  const [mode, setMode] = useState('login') // login | signup
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  const goTo = location.state?.from || '/app'
  if (user) return <Navigate to={goTo} replace />

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const signup = mode === 'signup'

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setInfo('')
    setBusy(true)
    const { data, error: err } = signup
      ? await signUp(form.email.trim(), form.password, form.name.trim())
      : await signIn(form.email.trim(), form.password)
    setBusy(false)
    if (err) {
      setError(err.message)
      return
    }
    // With "Confirm email" on, sign-up returns no session until the link is clicked
    if (signup && !data.session) {
      setInfo('Account created. Check your email for the confirmation link, then log in.')
      setMode('login')
      return
    }
    navigate(goTo, { replace: true })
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
          <h1 className="text-2xl font-semibold tracking-tight">{signup ? 'Create your Rwt account' : 'Log in to Rwt'}</h1>
          <p className="mt-1 text-sm text-muted">See your machines, alerts and repair reports.</p>
          {signup && (
            <div role="note" className="mt-6 flex gap-3 rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-warning-ink">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p>
                <span className="font-semibold">AI use is limited for new accounts.</span> Rwt runs on limited AI credits, so a
                new account gets one manual lookup, one AI repair answer and one parts search. Everything else (machines, live
                sensors, alerts, repair log) has no limit.
              </p>
            </div>
          )}
          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            {signup && (
              <label className="block text-sm font-medium">
                Full name
                <input type="text" autoComplete="name" required value={form.name} onChange={set('name')} className={field} />
              </label>
            )}
            <label className="block text-sm font-medium">
              Work email
              <input
                type="email"
                autoComplete="email"
                required
                placeholder="you@company.com"
                value={form.email}
                onChange={set('email')}
                className={field}
              />
            </label>
            <label className="block text-sm font-medium">
              Password
              <input
                type="password"
                autoComplete={signup ? 'new-password' : 'current-password'}
                required
                minLength={6}
                value={form.password}
                onChange={set('password')}
                className={field}
              />
            </label>
            {error && (
              <p role="alert" className="rounded-lg bg-critical-soft px-3 py-2 text-sm text-critical-ink">
                {error}
              </p>
            )}
            {info && (
              <p role="status" className="rounded-lg bg-healthy-soft px-3 py-2 text-sm text-healthy-ink">
                {info}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-muted">
            {signup ? 'Already have an account?' : 'New to Rwt?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(signup ? 'login' : 'signup')
                setError('')
                setInfo('')
              }}
              className="font-medium text-brand underline-offset-4 hover:underline"
            >
              {signup ? 'Log in' : 'Create an account'}
            </button>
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
