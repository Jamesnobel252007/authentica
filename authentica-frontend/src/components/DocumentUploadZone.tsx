import { useCallback, useRef, useState } from 'react'
import { UploadCloud, FileText, X, AlertCircle } from 'lucide-react'
import clsx from 'clsx'

const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png']
const ACCEPTED_EXTENSIONS = '.pdf,.jpg,.jpeg,.png'
const MAX_SIZE_BYTES = 15 * 1024 * 1024 // 15MB

interface DocumentUploadZoneProps {
  file: File | null
  onFileSelected: (file: File) => void
  onClear: () => void
}

export default function DocumentUploadZone({ file, onFileSelected, onClear }: DocumentUploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const validateAndSet = useCallback(
    (candidate: File) => {
      if (!ACCEPTED_TYPES.includes(candidate.type)) {
        setError('Unsupported file type. Upload a PDF, JPG, or PNG.')
        return
      }
      if (candidate.size > MAX_SIZE_BYTES) {
        setError('File is too large. Maximum size is 15MB.')
        return
      }
      setError(null)
      onFileSelected(candidate)
    },
    [onFileSelected],
  )

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      setIsDragging(false)
      const dropped = e.dataTransfer.files?.[0]
      if (dropped) validateAndSet(dropped)
    },
    [validateAndSet],
  )

  if (file) {
    const isImage = file.type.startsWith('image/')
    const previewUrl = isImage ? URL.createObjectURL(file) : null
    return (
      <div className="card p-4 flex items-center gap-4">
        <div className="h-16 w-16 flex-none rounded border border-line bg-canvas flex items-center justify-center overflow-hidden">
          {previewUrl ? (
            <img src={previewUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <FileText size={24} className="text-ink-faint" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink truncate">{file.name}</p>
          <p className="text-xs text-ink-muted mt-0.5">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="btn-ghost flex-none"
          aria-label="Remove uploaded file"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    )
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click()
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={clsx(
          'flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed px-6 py-14 text-center cursor-pointer transition-colors',
          isDragging ? 'border-accent-500 bg-accent-50' : 'border-line-strong bg-surface hover:border-accent-300',
        )}
        aria-label="Upload document — click or drag and drop a PDF, JPG, or PNG file"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-50 text-accent-600">
          <UploadCloud size={20} aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-medium text-ink">
            Drag and drop a document, or <span className="text-accent-600">browse</span>
          </p>
          <p className="text-xs text-ink-muted mt-1">PDF, JPG, or PNG — up to 15MB</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS}
          className="sr-only"
          onChange={(e) => {
            const selected = e.target.files?.[0]
            if (selected) validateAndSet(selected)
            e.target.value = ''
          }}
        />
      </div>
      {error && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-risk-fg" role="alert">
          <AlertCircle size={14} aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  )
}
