import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileStack, CheckCircle2, AlertTriangle, ShieldAlert, Plus, Eye } from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import StatCard from '@/components/StatCard'
import StatusBadge from '@/components/StatusBadge'
import DataTable, { type DataTableColumn } from '@/components/DataTable'
import { getDashboardStats, getRecentVerifications } from '@/services/verificationService'
import type { DashboardStats, VerificationSummary } from '@/types'

export default function DashboardPage() {
  const navigate = useNavigate()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [recent, setRecent] = useState<VerificationSummary[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([getDashboardStats(), getRecentVerifications(5)]).then(([s, r]) => {
      if (!active) return
      setStats(s)
      setRecent(r)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  const columns: DataTableColumn<VerificationSummary>[] = [
    { key: 'documentName', header: 'Document', render: (r) => <span className="font-medium text-ink">{r.documentName}</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'createdAt',
      header: 'Date',
      render: (r) => (
        <span className="text-ink-muted">{new Date(r.createdAt).toLocaleDateString()}</span>
      ),
    },
    {
      key: 'action',
      header: '',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            navigate(`/results/${r.id}`)
          }}
          className="btn-ghost"
        >
          <Eye size={14} aria-hidden="true" />
          View
        </button>
      ),
      className: 'text-right',
    },
  ]

  return (
    <AppShell title="Dashboard">
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-ink-muted">A summary of your organization's document verifications.</p>
        <button type="button" onClick={() => navigate('/verify')} className="btn-primary">
          <Plus size={16} aria-hidden="true" />
          Verify a Document
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Total Verifications" value={loading ? '—' : stats?.total ?? 0} icon={FileStack} tone="neutral" />
        <StatCard label="Verified" value={loading ? '—' : stats?.verified ?? 0} icon={CheckCircle2} tone="verified" />
        <StatCard label="Needs Review" value={loading ? '—' : stats?.needsReview ?? 0} icon={AlertTriangle} tone="review" />
        <StatCard label="High Risk" value={loading ? '—' : stats?.highRisk ?? 0} icon={ShieldAlert} tone="risk" />
      </div>

      <div className="card">
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <h2 className="text-sm font-semibold text-ink">Recent verifications</h2>
          <button type="button" onClick={() => navigate('/history')} className="text-xs font-medium text-accent-600 hover:text-accent-700">
            View all
          </button>
        </div>
        <DataTable
          columns={columns}
          rows={recent}
          getRowKey={(r) => r.id}
          onRowClick={(r) => navigate(`/results/${r.id}`)}
          emptyMessage={loading ? 'Loading…' : 'No verifications yet. Upload a document to get started.'}
        />
      </div>
    </AppShell>
  )
}
