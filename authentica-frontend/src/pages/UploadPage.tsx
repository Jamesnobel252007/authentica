import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ListChecks } from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import DocumentUploadZone from '@/components/DocumentUploadZone'
import {
  uploadDocument,
  createAnalysis,
  processAnalysis,
} from '@/services/api'

import { PROGRESS_STEP_DEFINITIONS } from '@/services/verificationService'

export default function UploadPage() {
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
const [error, setError] = useState<string | null>(null)

  const methodCount = PROGRESS_STEP_DEFINITIONS.length - 1 // exclude "Document received"

async function handleStartVerification() {
  if (!file) return

  setSubmitting(true)
  setError(null)

  try {
    // 1. Upload document to Node backend
    const uploadResponse = await uploadDocument(file)

    const documentId = uploadResponse.document._id

    // 2. Create analysis record
    const analysisResponse = await createAnalysis(documentId)

    const analysisId = analysisResponse.analysis._id

    // 3. Start AI processing
    // Don't wait for the 6-7 second AI process.
    // AnalysisPage will monitor the status.
    void processAnalysis(analysisId).catch((error) => {
      console.error('Analysis processing failed:', error)
    })

    // 4. Move to real analysis page
    navigate(`/analysis/${analysisId}`)
  } catch (error) {
    console.error('Verification start failed:', error)

    setError(
      error instanceof Error
        ? error.message
        : 'Failed to start verification'
    )
  } finally {
    setSubmitting(false)
  }
}

  return (
    <AppShell title="Verify a Document">
      <div className="max-w-2xl">
        <p className="text-sm text-ink-muted mb-6">
          Upload a document to check it for authenticity. Every file is automatically run through
          the full {methodCount}-method verification pipeline — there's nothing to configure.
        </p>

        <div className="card p-6 space-y-6">
          <div>
            <span className="label-text">Document file</span>
            <DocumentUploadZone file={file} onFileSelected={setFile} onClear={() => setFile(null)} />
          </div>

          <div className="rounded border border-line bg-canvas p-4">
            <div className="flex items-center gap-2 mb-2">
              <ListChecks size={15} className="text-accent-600" aria-hidden="true" />
              <p className="text-sm font-medium text-ink">All {methodCount} methods run automatically</p>
            </div>
            <p className="text-xs text-ink-muted mb-3">
              Forensic imaging, content, and issuer checks — no document type to pick, nothing skipped.
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-ink-soft">
              {PROGRESS_STEP_DEFINITIONS.filter((s) => s.id !== 'received').map((s, i) => (
                <li key={s.id} className="flex gap-1.5">
                  <span className="text-ink-faint font-mono w-4 flex-none">{i + 1}.</span>
                  {s.label}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex justify-end pt-2 border-t border-line">
            <button
              type="button"
              disabled={!file || submitting}
              onClick={handleStartVerification}
              className="btn-primary"
            >
              {submitting ? 'Starting…' : 'Start Verification'}
              {!submitting && <ArrowRight size={15} aria-hidden="true" />}
            </button>
            {error && (
  <div className="rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
    {error}
  </div>
)}
          </div>
        </div>
      </div>
    </AppShell>
  )
}
