import type { ExtractedInfo } from '@/types'

interface ExtractedInfoCardProps {
  info: ExtractedInfo
}

const FIELD_LABELS: { key: keyof ExtractedInfo; label: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'idNumber', label: 'ID number' },
  { key: 'institution', label: 'Institution' },
  { key: 'course', label: 'Course' },
  { key: 'issueDate', label: 'Issue date' },
  { key: 'marks', label: 'Marks / grade' },
  { key: 'documentNumber', label: 'Document number' },
]

export default function ExtractedInfoCard({ info }: ExtractedInfoCardProps) {
  const fields = FIELD_LABELS.filter(({ key }) => info[key])

  return (
    <div className="card p-5">
      <h3 className="text-sm font-semibold text-ink mb-4">Extracted information</h3>
      {fields.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Not available — this build doesn't include an OCR/text-extraction service to read document
          fields yet. See the evidence summary below for what was actually checked.
        </p>
      ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          {fields.map(({ key, label }) => (
            <div key={key}>
              <dt className="text-xs text-ink-muted">{label}</dt>
              <dd className="text-sm text-ink font-mono mt-0.5 break-words">{info[key]}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
