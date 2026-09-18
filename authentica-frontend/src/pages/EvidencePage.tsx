import { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { ChevronLeft, Download, ScanEye, Loader2, Check, TriangleAlert, Circle } from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import StatusBadge from '@/components/StatusBadge'
import EvidenceChecklistItem from '@/components/EvidenceChecklistItem'
import { getAnalysis } from '@/services/api'
import { mapBackendAnalysis } from '@/services/analysisMapper'
import type { EvidenceCategory, EvidenceItem, VerificationDetail } from '@/types'
import { downloadVerificationPdf } from '@/services/pdfExport'

const CATEGORY_LABELS: Record<EvidenceCategory, string> = {
  image_metadata: 'Image quality & metadata',
  ela: 'Error Level Analysis (ELA)',
  copy_move: 'Copy-move detection',
  noise_analysis: 'Noise analysis',
  font_edge: 'Font & edge analysis',
  pixel_color: 'Pixel & color consistency',
  ocr_consistency: 'OCR + data consistency',
  template_comparison: 'Template comparison',
  qr_barcode: 'QR / barcode verification',
  digital_signature: 'Digital signature verification',
  issuer_verification: 'Official issuer / database verification',
  ai_tamper_localization: 'AI tamper localization',
}

// Groups mirror the pipeline architecture: image-level forensics run first,
// then content checks, then external/database checks, then AI localization.
const STAGE_GROUPS: { title: string; categories: EvidenceCategory[] }[] = [
  {
    title: '1. Image quality & metadata',
    categories: ['image_metadata'],
  },
  {
    title: '2. Forensic image analysis',
    categories: ['ela', 'copy_move', 'noise_analysis', 'font_edge', 'pixel_color'],
  },
  {
    title: '3. Content verification',
    categories: ['ocr_consistency', 'template_comparison'],
  },
  {
    title: '4. External & issuer verification',
    categories: ['qr_barcode', 'digital_signature', 'issuer_verification'],
  },
  {
    title: '5. AI tamper localization',
    categories: ['ai_tamper_localization'],
  },
]

function MethodTracker({ evidence }: { evidence: EvidenceItem[] }) {
  const passed = evidence.filter((e) => e.state === 'pass').length
  const flagged = evidence.filter((e) => e.state === 'flag').length
  const unavailable = evidence.filter((e) => e.state === 'unavailable').length

  return (
    <div className="grid grid-cols-3 gap-3">
      <div className="rounded border border-verified-border bg-verified-bg px-3 py-2.5 flex items-center gap-2">
        <Check size={14} className="text-verified-strong" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-verified-strong font-mono">{passed}</p>
          <p className="text-[11px] text-verified-fg leading-tight">Passed</p>
        </div>
      </div>
      <div className="rounded border border-review-border bg-review-bg px-3 py-2.5 flex items-center gap-2">
        <TriangleAlert size={14} className="text-review-strong" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-review-strong font-mono">{flagged}</p>
          <p className="text-[11px] text-review-fg leading-tight">Flagged</p>
        </div>
      </div>
      <div className="rounded border border-unavailable-border bg-unavailable-bg px-3 py-2.5 flex items-center gap-2">
        <Circle size={14} className="text-unavailable-strong" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-unavailable-strong font-mono">{unavailable}</p>
          <p className="text-[11px] text-unavailable-fg leading-tight">Not applicable</p>
        </div>
      </div>
    </div>
  )
}

export default function EvidencePage() {
  const { analysisId } =
  useParams<{ analysisId: string }>()
  const navigate = useNavigate()
  const [record, setRecord] = useState<VerificationDetail | null>(null)
  const [loading, setLoading] = useState(true)
const handleDownloadPdf = () => {
  if (!record) {
    return
  }

  downloadVerificationPdf(record)
}
  useEffect(() => {
  if (!analysisId) {
    setLoading(false)
    return
  }

  let active = true

  async function loadEvidence() {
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
        'Failed to load evidence:',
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

  loadEvidence()

  return () => {
    active = false
  }
}, [analysisId])

  if (loading) {
    return (
      <AppShell title="Detailed Report">
        <div className="flex items-center gap-2 text-ink-muted text-sm">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          Loading report…
        </div>
      </AppShell>
    )
  }

  if (!record) {
    return (
      <AppShell title="Detailed Report">
        <p className="text-sm text-ink-muted">We couldn't find that verification.</p>
      </AppShell>
    )
  }

  const byCategory = new Map(record.evidence.map((item) => [item.category, item]))

  return (
    <AppShell title="Detailed Report">
      <div className="max-w-3xl">
        <Link
          to={`/result/${record.id}`}
          className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink mb-4"
        >
          <ChevronLeft size={15} aria-hidden="true" />
          Back to result summary
        </Link>

        <div className="card p-5 mb-6">
          <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
            <div>
              <p className="text-sm font-medium text-ink">{record.documentName}</p>
              <p className="text-xs text-ink-muted font-mono mt-0.5">{record.id}</p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={record.status} />
              <button type="button" onClick={() => navigate(`/tamper-map/${record.id}`)} className="btn-secondary">
                <ScanEye size={14} aria-hidden="true" />
                Tamper Map
              </button>
<button
  type="button"
  className="btn-primary"
  onClick={handleDownloadPdf}
  disabled={!record}
  title={
    record
      ? 'Download verification report as PDF'
      : 'Verification data is not available'
  }
>
                <Download size={14} aria-hidden="true" />
                Download PDF
              </button>
            </div>
          </div>
          <MethodTracker evidence={record.evidence} />
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-ink mb-1">Full 12-method breakdown</h3>
          <p className="text-xs text-ink-muted mb-2">
            Every method run against this document, grouped by pipeline stage, with the reasoning
            behind each result.
          </p>

          {STAGE_GROUPS.map((group) => (
            <div key={group.title} className="mt-5 first:mt-4">
              <p className="text-xs font-semibold text-accent-600 uppercase tracking-wide mb-1">
                {group.title}
              </p>
              <ul className="divide-y divide-line">
                {group.categories.map((category) => {
                  const item = byCategory.get(category)
                  if (!item) return null
                  return (
                    <li key={item.id}>
                      <p className="text-xs font-medium text-ink-faint mt-2 mb-0.5">
                        {CATEGORY_LABELS[category]}
                      </p>
                      <EvidenceChecklistItem label={item.label} state={item.state} explanation={item.explanation} />
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>

        {record.tamperRegions.length > 0 && (
          <div className="card p-5 mt-6">
            <h3 className="text-sm font-semibold text-ink mb-3">Suspicious regions</h3>
            <ul className="space-y-3">
              {record.tamperRegions.map((region) => (
                <li key={region.id} className="rounded border border-risk-border bg-risk-bg p-3">
                  <p className="text-sm font-medium text-risk-strong">{region.label}</p>
                  <p className="text-sm text-risk-fg mt-0.5">{region.explanation}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </AppShell>
  )
}
