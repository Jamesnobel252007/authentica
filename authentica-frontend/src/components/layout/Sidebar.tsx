import { NavLink } from 'react-router-dom'
import { LayoutDashboard, UploadCloud, History, Settings, ShieldCheck } from 'lucide-react'
import clsx from 'clsx'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/verify', label: 'Verify a Document', icon: UploadCloud },
  { to: '/history', label: 'History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export default function Sidebar() {
  return (
    <aside className="hidden md:flex w-60 flex-none flex-col border-r border-line bg-surface">
      <div className="flex items-center gap-2 px-5 h-16 border-b border-line">
        <span className="flex h-8 w-8 items-center justify-center rounded bg-accent-600 text-white">
          <ShieldCheck size={16} aria-hidden="true" />
        </span>
        <span className="font-semibold text-ink tracking-tight">Authentica</span>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Primary">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              clsx(
                'flex items-center gap-3 rounded px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-accent-50 text-accent-700'
                  : 'text-ink-soft hover:bg-canvas hover:text-ink',
              )
            }
          >
            <Icon size={17} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="px-5 py-4 border-t border-line text-xs text-ink-faint">
        Authentica v0.1 — MVP
      </div>
    </aside>
  )
}
