import { Link } from 'react-router-dom'
import { ShieldQuestion } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-canvas px-4 text-center">
      <ShieldQuestion size={32} className="text-ink-faint mb-4" aria-hidden="true" />
      <h1 className="text-lg font-semibold text-ink mb-1">Page not found</h1>
      <p className="text-sm text-ink-muted mb-6">The page you're looking for doesn't exist.</p>
      <Link to="/dashboard" className="btn-primary">
        Back to dashboard
      </Link>
    </div>
  )
}
