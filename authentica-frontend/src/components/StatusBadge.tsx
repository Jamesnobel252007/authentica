import { CheckCircle2, AlertTriangle, ShieldAlert, MinusCircle } from 'lucide-react'
import clsx from 'clsx'
import type { VerificationStatus } from '@/types'

type BadgeStatus = VerificationStatus | 'unavailable'

const CONFIG: Record<
  BadgeStatus,
  { label: string; icon: typeof CheckCircle2; classes: string }
> = {
  verified: {
    label: 'Verified',
    icon: CheckCircle2,
    classes: 'bg-verified-bg text-verified-strong border-verified-border',
  },
  needs_review: {
    label: 'Needs Review',
    icon: AlertTriangle,
    classes: 'bg-review-bg text-review-strong border-review-border',
  },
  high_risk: {
    label: 'High Risk',
    icon: ShieldAlert,
    classes: 'bg-risk-bg text-risk-strong border-risk-border',
  },
  unavailable: {
    label: 'Unavailable',
    icon: MinusCircle,
    classes: 'bg-unavailable-bg text-unavailable-strong border-unavailable-border',
  },
}

interface StatusBadgeProps {
  status: BadgeStatus
  size?: 'sm' | 'md'
}

export default function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const { label, icon: Icon, classes } = CONFIG[status]
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded border font-medium',
        classes,
        size === 'sm' ? 'text-xs px-2 py-1' : 'text-sm px-3 py-1.5',
      )}
    >
      <Icon size={size === 'sm' ? 13 : 15} aria-hidden="true" strokeWidth={2.25} />
      {label}
    </span>
  )
}
