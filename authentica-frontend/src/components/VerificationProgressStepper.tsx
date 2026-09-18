import { Check, Loader2 } from 'lucide-react'
import clsx from 'clsx'
import type { ProgressStep } from '@/types'

interface VerificationProgressStepperProps {
  steps: ProgressStep[]
}

export default function VerificationProgressStepper({ steps }: VerificationProgressStepperProps) {
  return (
    <ol className="relative">
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1
        return (
          <li key={step.id} className="relative flex gap-4 pb-8 last:pb-0">
            {!isLast && (
              <span
                aria-hidden="true"
                className={clsx(
                  'absolute left-[11px] top-6 w-px',
                  step.state === 'complete' ? 'bg-accent-500' : 'bg-line-strong',
                )}
                style={{ height: 'calc(100% - 8px)' }}
              />
            )}
            <span
              className={clsx(
                'relative z-10 flex h-6 w-6 flex-none items-center justify-center rounded-full border-2 transition-colors',
                step.state === 'complete' && 'bg-accent-600 border-accent-600 text-white',
                step.state === 'active' && 'border-accent-600 bg-white text-accent-600',
                step.state === 'pending' && 'border-line-strong bg-white text-ink-faint',
              )}
              aria-hidden="true"
            >
              {step.state === 'complete' && <Check size={13} strokeWidth={3} />}
              {step.state === 'active' && <Loader2 size={13} className="animate-spin" strokeWidth={3} />}
              {step.state === 'pending' && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
            </span>
            <div className="pt-0.5">
              <p
                className={clsx(
                  'text-sm font-medium transition-colors',
                  step.state === 'pending' ? 'text-ink-faint' : 'text-ink',
                )}
              >
                {step.label}
              </p>
              {step.state === 'active' && (
                <p className="text-xs text-accent-600 mt-0.5">In progress…</p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
