import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, Loader2 } from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import StatusBadge from '@/components/StatusBadge'
import TamperMapViewer from '@/components/TamperMapViewer'
import { getAnalysis } from '@/services/api'
import { mapBackendAnalysis } from '@/services/analysisMapper'
import type { VerificationDetail } from '@/types'

export default function TamperMapPage() {
 const { analysisId } =
  useParams<{ analysisId: string }>()
  const [record, setRecord] = useState<VerificationDetail | null>(null)
  const [loading, setLoading] = useState(true)

useEffect(() => {
  if (!analysisId) {
    setLoading(false)
    return
  }

  let active = true

  async function loadTamperMap() {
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
        'Failed to load tamper map:',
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

  loadTamperMap()

  return () => {
    active = false
  }
}, [analysisId])

  if (loading) {
    return (
      <AppShell title="Tamper Map">
        <div className="flex items-center gap-2 text-ink-muted text-sm">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          Loading document preview…
        </div>
      </AppShell>
    )
  }

  if (!record) {
    return (
      <AppShell title="Tamper Map">
        <p className="text-sm text-ink-muted">We couldn't find that verification.</p>
      </AppShell>
    )
  }

  return (
    <AppShell title="Tamper Map">
      <div className="max-w-2xl">
        <Link
          to={`/result/${record.id}`}
          className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink mb-4"
        >
          <ChevronLeft size={15} aria-hidden="true" />
          Back to result summary
        </Link>

        <div className="flex items-center justify-between mb-4">
          <p className="text-sm font-medium text-ink">{record.documentName}</p>
          <StatusBadge status={record.status} />
        </div>

        <TamperMapViewer
          documentLabel={record.previewImageLabel}
          regions={record.tamperRegions}
          previewImageUrl={record.previewImageUrl}
        />
      </div>
    </AppShell>
  )
}
