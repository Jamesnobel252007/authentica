import { Check, TriangleAlert, Circle } from 'lucide-react'
import clsx from 'clsx'
import type { EvidenceState } from '@/types'

interface EvidenceChecklistItemProps {
  label: string
  state: EvidenceState
  explanation: string
}

const ICONS: Record<EvidenceState, typeof Check> = {
  pass: Check,
  flag: TriangleAlert,
  unavailable: Circle,
}

const ICON_WRAP: Record<EvidenceState, string> = {
  pass: 'bg-verified-bg text-verified-strong',
  flag: 'bg-review-bg text-review-strong',
  unavailable: 'bg-unavailable-bg text-unavailable-fg',
}

export default function EvidenceChecklistItem({ label, state, explanation }: EvidenceChecklistItemProps) {
  const Icon = ICONS[state]
  return (
    <li className="flex gap-3 py-3">
      <span
        className={clsx(
          'mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full',
          ICON_WRAP[state],
        )}
        aria-hidden="true"
      >
        <Icon size={12} strokeWidth={2.75} />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink">{label}</p>
        <p className="text-sm text-ink-muted mt-0.5">{explanation}</p>
      </div>
    </li>
  )
}
