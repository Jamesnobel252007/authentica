import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { FileSearch, ScanEye, Loader2 } from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import StatusBadge from '@/components/StatusBadge'
import ExtractedInfoCard from '@/components/ExtractedInfoCard'
import EvidenceChecklistItem from '@/components/EvidenceChecklistItem'
import type { VerificationDetail } from '@/types'
import { getAnalysis } from '@/services/api'
import { mapBackendAnalysis } from '@/services/analysisMapper'

const BANNER_CLASSES: Record<VerificationDetail['status'], string> = {
  verified: 'bg-verified-bg border-verified-border',
  needs_review: 'bg-review-bg border-review-border',
  high_risk: 'bg-risk-bg border-risk-border',
}

export default function ResultPage() {
  const { analysisId } =
  useParams<{ analysisId: string }>()
  const navigate = useNavigate()
  const [record, setRecord] = useState<VerificationDetail | null>(null)
  const [loading, setLoading] = useState(true)

useEffect(() => {
  if (!analysisId) {
    setLoading(false)
    return
  }

  let active = true

  async function loadResult() {
    try {
      setLoading(true)

      const response =
        await getAnalysis(analysisId)

      if (!active) return

      if (response.analysis.status !== 'completed') {
        setLoading(false)
        return
      }

      const mapped =
        mapBackendAnalysis(response.analysis)

      setRecord(mapped)
    } catch (error) {
      console.error(
        'Failed to load analysis result:',
        error
      )

      if (active) {
        setRecord(null)
      }
    } finally {
      if (active) {
        setLoading(false)
      }
    }
  }

  loadResult()

  return () => {
    active = false
  }
}, [analysisId])

  if (loading) {
    return (
      <AppShell title="Result Summary">
        <div className="flex items-center gap-2 text-ink-muted text-sm">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          Loading result…
        </div>
      </AppShell>
    )
  }

  if (!record) {
    return (
      <AppShell title="Result Summary">
        <p className="text-sm text-ink-muted">We couldn't find that verification.</p>
      </AppShell>
    )
  }

  return (
    <AppShell title="Result Summary">
      <div className="max-w-3xl space-y-6">
        <div className={`rounded-md border p-5 ${BANNER_CLASSES[record.status]}`}>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <StatusBadge status={record.status} size="md" />
              <p className="text-sm text-ink-soft mt-2 max-w-xl">{record.reasonSummary}</p>
            </div>
            <div className="text-right text-xs text-ink-muted">
              <p className="font-mono">{record.id}</p>
              <p>{new Date(record.createdAt).toLocaleString()}</p>
            </div>
          </div>
        </div>

        <ExtractedInfoCard info={record.extractedInfo} />

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-ink mb-1">Evidence summary</h3>
          <p className="text-xs text-ink-muted mb-2">A quick look at what was checked and why.</p>
          <ul className="divide-y divide-line">
            {record.evidence.map((item) => (
              <EvidenceChecklistItem
                key={item.id}
                label={item.label}
                state={item.state}
                explanation={item.explanation}
              />
            ))}
          </ul>
        </div>

        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => navigate(`/evidence/${record.id}`)} className="btn-secondary">
            <FileSearch size={15} aria-hidden="true" />
            View Detailed Report
          </button>
          <button type="button" onClick={() => navigate(`/tamper-map/${record.id}`)} className="btn-secondary">
            <ScanEye size={15} aria-hidden="true" />
            View Tamper Map
          </button>
        </div>
      </div>
    </AppShell>
  )
}
