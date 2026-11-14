import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom'
import { Bell, BookOpen, CircleHelp, Cpu, LayoutDashboard, LogOut, Search, Siren, Wrench } from 'lucide-react'
import Wordmark from '../brand/Wordmark'
import SiteFooter from '../brand/SiteFooter'
import Toast from './Toast'
import FirstLoginTour from './FirstLoginTour'
import { useData } from '../../data/store'
import { useAuth } from '../../data/auth'
import { markTourSeen, tourSeen } from '../../lib/tourState'

// The record pages first, then a gap, then the one assistant page. `short` is the label under a phone
// tab, where "Repair guide AI" would not fit; `gap` opens space before the item in the sidebar and
// draws a thin divider before it in the phone bar.
const NAV = [
  { to: '/app', label: 'Dashboard', Icon: LayoutDashboard, end: true },
  { to: '/app/machines', label: 'Machines', Icon: Cpu },
  { to: '/app/alerts', label: 'Alerts', Icon: Siren, badge: true },
  { to: '/app/repairs', label: 'Repair log', Icon: Wrench },
  { to: '/app/guide', label: 'Repair guide AI', short: 'Guide AI', Icon: BookOpen, gap: true },
]

export default function AppShell() {
  const { alerts } = useData()
  const { user, profile, signOut } = useAuth()
  const { pathname } = useLocation()
  const openCount = alerts.filter((a) => a.state !== 'resolved').length

  // The first-login tour: starts by itself, once, on the dashboard. The ? button runs it again.
  const [tourOpen, setTourOpen] = useState(false)
  useEffect(() => {
    if (!user || pathname !== '/app' || tourSeen(user)) return undefined
    const t = setTimeout(() => setTourOpen(true), 700) // let the page paint first
    return () => clearTimeout(t)
  }, [user, pathname])
  const closeTour = useCallback(() => {
    setTourOpen(false)
    markTourSeen(user)
  }, [user])

  return (
    <div className="min-h-dvh md:flex">
      {/* Sidebar — desktop */}
      <aside className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <Link to="/" className="px-5 py-5">
          <Wordmark />
        </Link>
        <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Main">
          {NAV.map(({ to, label, Icon, end, badge, gap }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              data-tour={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${gap ? 'mt-4' : ''} ${
                  isActive ? 'bg-brand-soft text-brand' : 'text-muted hover:bg-stone-100 hover:text-ink'
                }`
              }
            >
              <Icon className="size-4.5" aria-hidden />
              {label}
              {badge && openCount > 0 && (
                <span className="ml-auto rounded-full bg-critical px-1.5 text-xs font-semibold text-white tabular-nums">
                  {openCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line px-3 py-3">
          <p className="px-3 text-xs text-muted">Rwt · hackathon build</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="no-print sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur sm:px-6">
          <Link to="/" className="md:hidden">
            <Wordmark />
          </Link>
          <label className="relative ml-auto hidden max-w-sm flex-1 sm:block md:ml-0">
            <span className="sr-only">Search machines</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" strokeWidth={1.5} aria-hidden />
            <input
              type="search"
              placeholder="Search machines, alerts…"
              className="h-10 w-full rounded-lg border border-line bg-bg pl-9 pr-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
            />
          </label>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              title="Take the tour"
              aria-label="Take the tour"
              className="grid size-11 place-items-center rounded-lg text-muted hover:bg-stone-100 hover:text-ink md:size-10"
            >
              <CircleHelp className="size-5" aria-hidden />
            </button>
            <Link
              to="/app/alerts"
              className="relative grid size-11 place-items-center rounded-lg text-muted hover:bg-stone-100 hover:text-ink md:size-10"
              aria-label={`${openCount} active alerts`}
            >
              <Bell className="size-5" aria-hidden />
              {openCount > 0 && (
                <span className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-critical px-1 text-[10px] font-bold tabular-nums text-white">
                  {openCount}
                </span>
              )}
            </Link>
            <div className="flex items-center gap-2">
              <span className="grid size-9 place-items-center rounded-full bg-brand text-sm font-semibold text-white">
                {profile?.initials}
              </span>
              <span className="hidden text-sm leading-tight lg:block">
                <span className="block font-medium">{profile?.name}</span>
                <span className="block text-xs text-muted">{profile?.email}</span>
              </span>
              <button
                type="button"
                onClick={signOut}
                title="Log out"
                aria-label="Log out"
                className="grid size-11 place-items-center rounded-lg text-muted hover:bg-stone-100 hover:text-ink md:size-10"
              >
                <LogOut className="size-4.5" aria-hidden />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-6 pt-6 sm:px-6">
          <Outlet />
        </main>

        {/* Legal strip; the bottom padding keeps it clear of the fixed tab bar on phones */}
        <div className="mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6 md:pb-2">
          <SiteFooter flush />
        </div>
      </div>

      {/* Bottom tabs — mobile (engineers in the field) */}
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface md:hidden"
        aria-label="Main"
      >
        {NAV.map(({ to, label, short, Icon, end, badge, gap }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            data-tour={to}
            aria-label={label}
            className={({ isActive }) =>
              `relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition-[color,scale] active:scale-[0.96] ${
                gap ? 'before:absolute before:bottom-2.5 before:left-0 before:top-2.5 before:w-px before:bg-line' : ''
              } ${isActive ? 'text-brand' : 'text-muted'}`
            }
          >
            <Icon className="size-5" aria-hidden />
            {short ?? label}
            {badge && openCount > 0 && (
              <span className="absolute right-[calc(50%-18px)] top-1.5 size-2 rounded-full bg-critical" />
            )}
          </NavLink>
        ))}
      </nav>

      <Toast />
      <FirstLoginTour open={tourOpen} onClose={closeTour} />
    </div>
  )
}
