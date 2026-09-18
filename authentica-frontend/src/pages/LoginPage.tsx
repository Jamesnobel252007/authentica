import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, Loader2, AlertCircle } from 'lucide-react'
import { login, requestPasswordReset } from '@/services/authService'
import { useAuth } from '@/context/AuthContext'

export default function LoginPage() {
  const navigate = useNavigate()
  const { setUser } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resetSent, setResetSent] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const user = await login({ email, password })
      setUser(user)
      navigate('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleForgotPassword() {
    if (!email) {
      setError('Enter your email above first, then select "Forgot password".')
      return
    }
    setError(null)
    await requestPasswordReset(email)
    setResetSent(true)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 justify-center mb-8">
          <span className="flex h-9 w-9 items-center justify-center rounded bg-accent-600 text-white">
            <ShieldCheck size={18} aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold text-ink tracking-tight">Authentica</span>
          <span className="text-[10px] font-mono uppercase tracking-wide text-ink-faint border border-line rounded px-1.5 py-0.5">
          
          </span>
        </div>

        <div className="card p-7">
          <h1 className="text-base font-semibold text-ink mb-1">Sign in to your workspace</h1>
          <p className="text-sm text-ink-muted mb-6">Verify documents with confidence.</p>

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-4">
              <label htmlFor="email" className="label-text">
                Work email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@organization.com"
                className="input-field"
              />
            </div>
            <div className="mb-2">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="label-text mb-0">
                  Password
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-medium text-accent-600 hover:text-accent-700"
                >
                  Forgot password?
                </button>
              </div>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field"
              />
            </div>

            {resetSent && (
              <p className="mt-3 text-xs text-verified-fg">
                If an account exists for that email, a reset link has been sent.
              </p>
            )}

            {error && (
              <p className="mt-3 flex items-center gap-1.5 text-sm text-risk-fg" role="alert">
                <AlertCircle size={14} aria-hidden="true" />
                {error}
              </p>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full mt-6">
              {loading && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>

        <p className="text-xs text-ink-faint text-center mt-6">
        </p>
      </div>
    </div>
  )
}
