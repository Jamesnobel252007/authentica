import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { AuthUser } from '@/types'
import {
  getStoredUser,
  logout as logoutAuth,
} from '@/services/authService'

interface AuthContextValue {
  user: AuthUser | null
  setUser: (user: AuthUser | null) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser())

  const handleSetUser = (user: AuthUser | null) => {
    setUser(user)

    if (user) {
      localStorage.setItem('authUser', JSON.stringify(user))
    }
  }

  const handleLogout = () => {
    logoutAuth()
    setUser(null)
  }

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      setUser: handleSetUser,
      logout: handleLogout,
    }),
    [user],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)

  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }

  return ctx
}