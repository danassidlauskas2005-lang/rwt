import { NavLink, Outlet, Link } from 'react-router-dom'
import { Bell, BookOpen, Cpu, LayoutDashboard, Lightbulb, LogOut, Search, Siren, Wrench } from 'lucide-react'
import Wordmark from '../brand/Wordmark'
import SiteFooter from '../brand/SiteFooter'
import Toast from './Toast'
import { useData } from '../../data/store'
import { useAuth } from '../../data/auth'

const NAV = [
  { to: '/app', label: 'Dashboard', Icon: LayoutDashboard, end: true },
  { to: '/app/machines', label: 'Machines', Icon: Cpu },
  { to: '/app/alerts', label: 'Alerts', Icon: Siren, badge: true },
  { to: '/app/repairs', label: 'Repairs', Icon: Wrench },
]

export default function AppShell() {
  const { alerts, showNotes, toggleNotes } = useData()
  const { profile, signOut } = useAuth()
  const openCount = alerts.filter((a) => a.state !== 'resolved').length

  return (
    <div className="min-h-dvh md:flex">
      {/* Sidebar — desktop */}
      <aside className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <Link to="/" className="px-5 py-5">
          <Wordmark />
        </Link>
        <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Main">
          {NAV.map(({ to, label, Icon, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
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
          <Link to="/method" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted hover:bg-stone-100 hover:text-ink">
            <BookOpen className="size-4.5" aria-hidden /> How we built it
          </Link>
          <p className="px-3 pt-2 text-xs text-muted">Rwt · hackathon build</p>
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
              onClick={toggleNotes}
              aria-pressed={showNotes}
              title="Show why each part is designed the way it is"
              className={`flex h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors md:h-10 ${
                showNotes ? 'bg-brand-soft text-brand' : 'text-muted hover:bg-stone-100 hover:text-ink'
              }`}
            >
              <Lightbulb className="size-4" aria-hidden />
              <span className="sr-only sm:not-sr-only">Design notes</span>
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
        className="no-print fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-surface md:hidden"
        aria-label="Main"
      >
        {NAV.map(({ to, label, Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition-[color,scale] active:scale-[0.96] ${isActive ? 'text-brand' : 'text-muted'}`
            }
          >
            <Icon className="size-5" aria-hidden />
            {label}
            {badge && openCount > 0 && (
              <span className="absolute right-[calc(50%-18px)] top-1.5 size-2 rounded-full bg-critical" />
            )}
          </NavLink>
        ))}
      </nav>

      <Toast />
    </div>
  )
}
