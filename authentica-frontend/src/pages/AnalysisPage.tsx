import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ScanLine } from 'lucide-react'

import { getAnalysis } from '@/services/api'
import AppShell from '@/components/layout/AppShell'
import VerificationProgressStepper from '@/components/VerificationProgressStepper'
import { PROGRESS_STEP_DEFINITIONS } from '@/services/verificationService'

import type { ProgressStep } from '@/types'

function buildInitialSteps(): ProgressStep[] {
  return PROGRESS_STEP_DEFINITIONS.map((def, i) => ({
    ...def,
    state: i === 0 ? 'active' : 'pending',
  }))
}

export default function AnalysisPage() {
  const { analysisId } = useParams<{ analysisId: string }>()
  const navigate = useNavigate()

  const [status, setStatus] = useState<
    'queued' | 'processing' | 'completed' | 'failed'
  >('queued')

  const [error, setError] = useState<string | null>(null)

  const [steps, setSteps] = useState<ProgressStep[]>(
    buildInitialSteps()
  )

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!analysisId) {
      setError('Analysis ID is missing')
      return
    }

    let cancelled = false

    const checkAnalysis = async () => {
      try {
        const response = await getAnalysis(analysisId)

        if (cancelled) return

        const analysis = response.analysis

        setStatus(analysis.status)

        /*
         * QUEUED
         */
        if (analysis.status === 'queued') {
          setSteps((currentSteps) =>
            currentSteps.map((step, index) => ({
              ...step,
              state:
                index === 0
                  ? 'active'
                  : 'pending',
            }))
          )
        }

        /*
         * PROCESSING
         */
        if (analysis.status === 'processing') {
          setSteps((currentSteps) =>
            currentSteps.map((step, index) => ({
              ...step,
              state:
                index === 0
                  ? 'complete'
                  : index === 1
                    ? 'active'
                    : 'pending',
            }))
          )
        }

        /*
         * COMPLETED
         */
        if (analysis.status === 'completed') {
          if (intervalRef.current) {
            clearInterval(intervalRef.current)
          }

          setSteps((currentSteps) =>
            currentSteps.map((step) => ({
              ...step,
              state: 'complete',
            }))
          )

          setTimeout(() => {
            if (!cancelled) {
              navigate(`/result/${analysisId}`)
            }
          }, 800)
        }

        /*
         * FAILED
         */
        if (analysis.status === 'failed') {
          if (intervalRef.current) {
            clearInterval(intervalRef.current)
          }

          setError(
            analysis.error ||
              'Document analysis failed'
          )
        }
      } catch (err) {
        if (cancelled) return

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to check analysis status'
        )
      }
    }

    // Check immediately
    checkAnalysis()

    // Then poll every 1.5 seconds
    intervalRef.current = setInterval(
      checkAnalysis,
      1500
    )

    return () => {
      cancelled = true

      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [analysisId, navigate])

  const isProcessing =
    status === 'queued' ||
    status === 'processing'

  return (
    <AppShell title="Analysis in progress">
      <div className="max-w-lg">
        <div className="card p-6">

          <div className="flex items-center gap-3 mb-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-50 text-accent-600">
              <ScanLine
                size={18}
                aria-hidden="true"
              />
            </span>

            <div>
              <h2 className="text-sm font-semibold text-ink">
                {status === 'completed'
                  ? 'Analysis completed'
                  : status === 'failed'
                    ? 'Analysis failed'
                    : 'Running document verification'}
              </h2>

              <p className="text-xs text-ink-muted mt-0.5">
                {status === 'queued'
                  ? 'Your document is queued for analysis.'
                  : status === 'processing'
                    ? 'Authentica is analyzing your document.'
                    : status === 'completed'
                      ? 'Verification completed successfully.'
                      : 'Something went wrong during analysis.'}
              </p>
            </div>
          </div>

          <VerificationProgressStepper
            steps={steps}
          />

          {isProcessing && (
            <p className="text-xs text-ink-muted mt-5">
              Analysis is running. Please wait...
            </p>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p className="font-medium">
              Analysis failed
            </p>

            <p className="mt-1">
              {error}
            </p>
          </div>
        )}

      </div>
    </AppShell>
  )
}