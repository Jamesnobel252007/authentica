import { useState } from 'react'
import { FileWarning, ScanSearch } from 'lucide-react'
import clsx from 'clsx'
import type { TamperRegion } from '@/types'

interface TamperMapViewerProps {
  documentLabel: string
  regions: TamperRegion[]
  previewImageUrl?: string
}

type ViewMode = 'original' | 'tamper_map' | 'evidence'

const VIEW_MODES: { id: ViewMode; label: string }[] = [
  { id: 'original', label: 'Original' },
  { id: 'tamper_map', label: 'Tamper Map' },
  { id: 'evidence', label: 'Evidence' },
]

export default function TamperMapViewer({ documentLabel, regions, previewImageUrl }: TamperMapViewerProps) {
  const [mode, setMode] = useState<ViewMode>(regions.length ? 'tamper_map' : 'original')
  const [activeRegion, setActiveRegion] = useState<TamperRegion | null>(null)

  const showOverlay = mode !== 'original'

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-ink">Document preview</h3>
        <div className="inline-flex rounded border border-line-strong p-0.5 bg-canvas">
          {VIEW_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id)
                setActiveRegion(null)
              }}
              className={clsx(
                'px-3 py-1.5 text-xs font-medium rounded transition-colors',
                mode === m.id ? 'bg-surface text-ink shadow-card' : 'text-ink-muted hover:text-ink',
              )}
              aria-pressed={mode === m.id}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative rounded border border-line bg-canvas aspect-[3/4] overflow-hidden">
        {previewImageUrl ? (
          <img src={previewImageUrl} alt={documentLabel} className="absolute inset-0 h-full w-full object-contain bg-canvas" />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-ink-faint p-6">
            <ScanSearch size={28} aria-hidden="true" />
            <p className="text-xs text-center break-all">{documentLabel}</p>
            <p className="text-[11px] text-center text-ink-faint">No pixel preview available for this file type.</p>
          </div>
        )}

        {showOverlay &&
          regions.map((region) => (
            <button
              key={region.id}
              type="button"
              onClick={() => setActiveRegion(region)}
              className={clsx(
                'absolute rounded-sm border-2 transition-colors',
                activeRegion?.id === region.id
                  ? 'border-risk-fg bg-risk-bg/70'
                  : 'border-risk-fg/70 bg-risk-bg/40 hover:bg-risk-bg/60',
              )}
              style={{
                left: `${region.x}%`,
                top: `${region.y}%`,
                width: `${region.width}%`,
                height: `${region.height}%`,
              }}
              aria-label={`Suspicious region: ${region.label}. ${region.explanation}`}
            >
              <span className="sr-only">{region.label}</span>
            </button>
          ))}

        {mode === 'evidence' && regions.length === 0 && (
          <div className="absolute bottom-3 left-3 right-3 rounded border border-verified-border bg-verified-bg px-3 py-2 text-xs text-verified-strong">
            No suspicious regions were flagged on this document.
          </div>
        )}
      </div>

      {activeRegion ? (
        <div className="mt-4 flex gap-3 rounded border border-risk-border bg-risk-bg p-3">
          <FileWarning size={16} className="mt-0.5 flex-none text-risk-fg" aria-hidden="true" />
          <div>
            <p className="text-sm font-medium text-risk-strong">{activeRegion.label}</p>
            <p className="text-sm text-risk-fg mt-0.5">{activeRegion.explanation}</p>
          </div>
        </div>
      ) : (
        regions.length > 0 &&
        showOverlay && (
          <p className="mt-3 text-xs text-ink-muted">
            Select a highlighted region on the preview to see why it was flagged.
          </p>
        )
      )}
    </div>
  )
}
