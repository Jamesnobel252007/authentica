import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Eye } from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import StatusBadge from '@/components/StatusBadge'
import DataTable, { type DataTableColumn } from '@/components/DataTable'
import { listVerifications } from '@/services/verificationService'
import type { VerificationStatus, VerificationSummary } from '@/types'

type SortKey = 'date_desc' | 'date_asc' | 'name_asc'

const STATUS_FILTERS: { value: VerificationStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'verified', label: 'Verified' },
  { value: 'needs_review', label: 'Needs Review' },
  { value: 'high_risk', label: 'High Risk' },
]

export default function HistoryPage() {
  const navigate = useNavigate()
  const [records, setRecords] = useState<VerificationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<VerificationStatus | 'all'>('all')
  const [sortKey, setSortKey] = useState<SortKey>('date_desc')

  useEffect(() => {
    listVerifications().then((r) => {
      setRecords(r)
      setLoading(false)
    })
  }, [])

  const filtered = useMemo(() => {
    let result = [...records]
    if (statusFilter !== 'all') {
      result = result.filter((r) => r.status === statusFilter)
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase()
      result = result.filter(
        (r) => r.documentName.toLowerCase().includes(q) || r.id.toLowerCase().includes(q),
      )
    }
    result.sort((a, b) => {
      if (sortKey === 'date_asc') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      if (sortKey === 'name_asc') return a.documentName.localeCompare(b.documentName)
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
    return result
  }, [records, statusFilter, query, sortKey])

  const columns: DataTableColumn<VerificationSummary>[] = [
    { key: 'id', header: 'ID', render: (r) => <span className="font-mono text-xs text-ink-muted">{r.id}</span> },
    { key: 'documentName', header: 'Document', render: (r) => <span className="font-medium text-ink">{r.documentName}</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'uploadedBy', header: 'Uploaded by', render: (r) => <span className="text-ink-soft">{r.uploadedBy}</span> },
    {
      key: 'createdAt',
      header: 'Date',
      render: (r) => <span className="text-ink-muted">{new Date(r.createdAt).toLocaleDateString()}</span>,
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
    <AppShell title="History">
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or ID…"
            className="input-field pl-9"
            aria-label="Search verifications"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as VerificationStatus | 'all')}
          className="input-field w-auto"
          aria-label="Filter by status"
        >
          {STATUS_FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <select
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as SortKey)}
          className="input-field w-auto"
          aria-label="Sort verifications"
        >
          <option value="date_desc">Newest first</option>
          <option value="date_asc">Oldest first</option>
          <option value="name_asc">Document name (A–Z)</option>
        </select>
      </div>

      <div className="card">
        <DataTable
          columns={columns}
          rows={filtered}
          getRowKey={(r) => r.id}
          onRowClick={(r) => navigate(`/results/${r.id}`)}
          emptyMessage={loading ? 'Loading…' : 'No verifications match your filters.'}
        />
      </div>
    </AppShell>
  )
}
