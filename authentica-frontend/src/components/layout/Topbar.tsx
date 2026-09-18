import { useState } from 'react'
import { ChevronDown, LogOut, UserCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'

interface TopbarProps {
  title: string
}

export default function Topbar({ title }: TopbarProps) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="flex items-center justify-between h-16 px-6 border-b border-line bg-surface">
      <h1 className="text-lg font-semibold text-ink">{title}</h1>
      <div className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="flex items-center gap-2 rounded px-2 py-1.5 hover:bg-canvas transition-colors"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-100 text-accent-700">
            <UserCircle size={18} aria-hidden="true" />
          </span>
          <span className="hidden sm:block text-left">
            <span className="block text-sm font-medium text-ink leading-tight">
              {user?.name ?? 'Guest'}
            </span>
            <span className="block text-xs text-ink-muted leading-tight">{user?.role ?? ''}</span>
          </span>
          <ChevronDown size={14} className="text-ink-faint" aria-hidden="true" />
        </button>
        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-48 rounded-md border border-line bg-surface shadow-popover py-1 z-20"
          >
            <div className="px-3 py-2 border-b border-line">
              <p className="text-sm font-medium text-ink truncate">{user?.email}</p>
              <p className="text-xs text-ink-muted truncate">{user?.orgName}</p>
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false)
                logout()
                navigate('/login')
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-ink-soft hover:bg-canvas transition-colors"
            >
              <LogOut size={14} aria-hidden="true" />
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
