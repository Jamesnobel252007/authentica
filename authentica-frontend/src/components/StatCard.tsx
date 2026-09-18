import type { LucideIcon } from 'lucide-react'
import clsx from 'clsx'

interface StatCardProps {
  label: string
  value: number | string
  icon: LucideIcon
  tone?: 'neutral' | 'verified' | 'review' | 'risk'
}

const TONE_CLASSES: Record<NonNullable<StatCardProps['tone']>, string> = {
  neutral: 'bg-accent-50 text-accent-600',
  verified: 'bg-verified-bg text-verified-strong',
  review: 'bg-review-bg text-review-strong',
  risk: 'bg-risk-bg text-risk-strong',
}

export default function StatCard({ label, value, icon: Icon, tone = 'neutral' }: StatCardProps) {
  return (
    <div className="card p-5 flex items-start justify-between">
      <div>
        <p className="text-sm text-ink-muted">{label}</p>
        <p className="text-2xl font-semibold text-ink mt-2 font-mono">{value}</p>
      </div>
      <span className={clsx('flex h-9 w-9 items-center justify-center rounded-full', TONE_CLASSES[tone])}>
        <Icon size={17} aria-hidden="true" />
      </span>
    </div>
  )
}
