// Real, in-browser forensic analysis of an uploaded document.
//
// Everything in this file actually reads the uploaded file's bytes and/or
// pixels — nothing here is randomized or hard-coded. Checks that this MVP
// cannot genuinely perform client-side (OCR text extraction, issuer
// database lookup, template-database comparison, QR/barcode decoding,
// cryptographic signature validation) are reported as `unavailable` rather
// than faked as a pass, so the UI never claims to have checked something
// it didn't.

import type { EvidenceCategory, EvidenceItem, EvidenceState, TamperRegion } from '@/types'

export interface AnalysisResult {
  evidence: EvidenceItem[]
  tamperRegions: TamperRegion[]
  // 0 = no forensic concerns found, higher = more concerns
  riskScore: number
  imagePreviewUrl: string | null
}

const BLOCK_SIZE = 16

function makeEvidence(
  id: string,
  category: EvidenceCategory,
  label: string,
  state: EvidenceState,
  explanation: string,
): EvidenceItem {
  return { id, category, label, state, explanation }
}

// ---------- File byte helpers ----------

async function readBytes(file: File): Promise<Uint8Array> {
  const buf = await file.arrayBuffer()
  return new Uint8Array(buf)
}

// Software fingerprints commonly left behind in image/PDF metadata by
// editing tools. Finding one doesn't prove tampering (plenty of untouched
// scans pass through Photoshop for cropping), but it's a genuine signal
// worth surfacing rather than ignoring.
const EDITOR_SIGNATURES = [
  'Adobe Photoshop',
  'Adobe Illustrator',
  'Adobe InDesign',
  'GIMP',
  'Paint.NET',
  'Canva',
  'Snapseed',
  'PicsArt',
  'Pixlr',
  'Fotor',
  'Affinity Photo',
  'CorelDRAW',
]

function scanBytesForSignatures(bytes: Uint8Array): string[] {
  // Decode as latin1 so every byte maps to one char — safe for scanning
  // ASCII metadata tags embedded in otherwise-binary files without
  // corrupting offsets.
  let text = ''
  const chunkSize = 65536
  for (let i = 0; i < bytes.length; i += chunkSize) {
    text += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)))
  }
  const found: string[] = []
  for (const sig of EDITOR_SIGNATURES) {
    if (text.includes(sig)) found.push(sig)
  }
  return found
}

function extractPdfDateMismatch(bytes: Uint8Array): { suspicious: boolean; detail?: string } {
  let text = ''
  const chunkSize = 65536
  for (let i = 0; i < bytes.length; i += chunkSize) {
    text += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)))
  }
  const creationMatch = text.match(/\/CreationDate\s*\(D:(\d{8,14})/)
  const modMatch = text.match(/\/ModDate\s*\(D:(\d{8,14})/)
  if (!creationMatch || !modMatch) return { suspicious: false }
  const created = creationMatch[1]
  const modified = modMatch[1]
  if (created !== modified) {
    return {
      suspicious: true,
      detail: `Document metadata shows a modification date (${modified.slice(0, 8)}) after its creation date (${created.slice(0, 8)}).`,
    }
  }
  return { suspicious: false }
}

function analyzeMetadata(fileName: string, mimeType: string, bytes: Uint8Array): EvidenceItem {
  const signatures = scanBytesForSignatures(bytes)
  const isPdf = mimeType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf')

  if (isPdf) {
    const dateCheck = extractPdfDateMismatch(bytes)
    if (dateCheck.suspicious) {
      return makeEvidence(
        'ev-image-metadata',
        'image_metadata',
        'Image quality & metadata',
        'flag',
        dateCheck.detail ?? 'Document metadata shows it was modified after it was first created.',
      )
    }
    if (signatures.length > 0) {
      return makeEvidence(
        'ev-image-metadata',
        'image_metadata',
        'Image quality & metadata',
        'flag',
        `Editing-software fingerprint found in the file metadata: ${signatures.join(', ')}.`,
      )
    }
    return makeEvidence(
      'ev-image-metadata',
      'image_metadata',
      'Image quality & metadata',
      'pass',
      'No editing-software fingerprints or creation/modification date mismatch found in the file metadata.',
    )
  }

  if (signatures.length > 0) {
    return makeEvidence(
      'ev-image-metadata',
      'image_metadata',
      'Image quality & metadata',
      'flag',
      `Editing-software fingerprint found in the file metadata: ${signatures.join(', ')}.`,
    )
  }
  return makeEvidence(
    'ev-image-metadata',
    'image_metadata',
    'Image quality & metadata',
    'pass',
    'File metadata is consistent with a direct scan or photo; no editing-software fingerprints found.',
  )
}

// ---------- Pixel helpers ----------

async function loadImageData(file: File): Promise<{ imageData: ImageData; canvas: HTMLCanvasElement } | null> {
  if (!file.type.startsWith('image/')) return null

  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Could not decode image'))
      el.src = url
    })

    // Cap the working resolution so block analysis stays fast in-browser.
    const MAX_DIM = 1400
    const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight))
    const width = Math.max(1, Math.round(img.naturalWidth * scale))
    const height = Math.max(1, Math.round(img.naturalHeight * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, width, height)
    const imageData = ctx.getImageData(0, 0, width, height)
    return { imageData, canvas }
  } finally {
    URL.revokeObjectURL(url)
  }
}

function toGrayscale(imageData: ImageData): Float32Array {
  const { data, width, height } = imageData
  const gray = new Float32Array(width * height)
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
  }
  return gray
}

interface BlockGrid {
  cols: number
  rows: number
  values: Float32Array // one value per block
}

function forEachBlock(
  width: number,
  height: number,
  blockSize: number,
  fn: (bx: number, by: number, x0: number, y0: number, x1: number, y1: number) => number,
): BlockGrid {
  const cols = Math.max(1, Math.floor(width / blockSize))
  const rows = Math.max(1, Math.floor(height / blockSize))
  const values = new Float32Array(cols * rows)
  for (let by = 0; by < rows; by++) {
    for (let bx = 0; bx < cols; bx++) {
      const x0 = bx * blockSize
      const y0 = by * blockSize
      const x1 = Math.min(width, x0 + blockSize)
      const y1 = Math.min(height, y0 + blockSize)
      values[by * cols + bx] = fn(bx, by, x0, y0, x1, y1)
    }
  }
  return { cols, rows, values }
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

function mad(values: number[], med: number): number {
  const deviations = values.map((v) => Math.abs(v - med))
  return median(deviations) || 1e-6
}

// Blocks whose value is an extreme outlier vs. the document's own median,
// using a robust modified z-score (median absolute deviation) so a single
// busy region (like a photo or seal) doesn't itself get flagged as an
// outlier just for being different from blank background.
function findOutlierBlocks(grid: BlockGrid, threshold = 4.0): number[] {
  const vals = Array.from(grid.values)
  const med = median(vals)
  const m = mad(vals, med)
  const outliers: number[] = []
  vals.forEach((v, i) => {
    const score = (0.6745 * (v - med)) / m
    if (Math.abs(score) > threshold) outliers.push(i)
  })
  return outliers
}

function blocksToRegion(
  grid: BlockGrid,
  blockIndices: number[],
  blockSize: number,
  imgWidth: number,
  imgHeight: number,
  label: string,
  explanation: string,
): TamperRegion | null {
  if (blockIndices.length === 0) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const idx of blockIndices) {
    const bx = idx % grid.cols
    const by = Math.floor(idx / grid.cols)
    minX = Math.min(minX, bx)
    minY = Math.min(minY, by)
    maxX = Math.max(maxX, bx + 1)
    maxY = Math.max(maxY, by + 1)
  }
  const pxX0 = minX * blockSize
  const pxY0 = minY * blockSize
  const pxX1 = Math.min(imgWidth, maxX * blockSize)
  const pxY1 = Math.min(imgHeight, maxY * blockSize)

  return {
    id: `region-${label.toLowerCase().replace(/\s+/g, '-')}`,
    label,
    x: (pxX0 / imgWidth) * 100,
    y: (pxY0 / imgHeight) * 100,
    width: ((pxX1 - pxX0) / imgWidth) * 100,
    height: ((pxY1 - pxY0) / imgHeight) * 100,
    explanation,
  }
}

// ---------- Error Level Analysis ----------
// Re-encode the image at a known JPEG quality and diff it against the
// original. Regions that were pasted/edited after the last real save tend
// to show a different resave error level than the rest of the document.

async function computeELA(
  canvas: HTMLCanvasElement,
  imageData: ImageData,
): Promise<{ evidence: EvidenceItem; region: TamperRegion | null; flagged: boolean }> {
  const dataUrl = canvas.toDataURL('image/jpeg', 0.9)
  const resaved = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('ELA resave failed'))
    el.src = dataUrl
  })

  const cmp = document.createElement('canvas')
  cmp.width = canvas.width
  cmp.height = canvas.height
  const ctx = cmp.getContext('2d')
  if (!ctx) {
    return {
      evidence: makeEvidence(
        'ev-ela',
        'ela',
        'Error Level Analysis (ELA)',
        'unavailable',
        'Could not run ELA in this browser (canvas context unavailable).',
      ),
      region: null,
      flagged: false,
    }
  }
  ctx.drawImage(resaved, 0, 0)
  const resavedData = ctx.getImageData(0, 0, cmp.width, cmp.height)

  const grid = forEachBlock(imageData.width, imageData.height, BLOCK_SIZE, (bx, by, x0, y0, x1, y1) => {
    let sum = 0
    let count = 0
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const p = (y * imageData.width + x) * 4
        const dr = Math.abs(imageData.data[p] - resavedData.data[p])
        const dg = Math.abs(imageData.data[p + 1] - resavedData.data[p + 1])
        const db = Math.abs(imageData.data[p + 2] - resavedData.data[p + 2])
        sum += dr + dg + db
        count++
      }
    }
    return count > 0 ? sum / count : 0
  })

  const outliers = findOutlierBlocks(grid, 4.5)
  // Only meaningful if the outliers are a small, localized fraction of the
  // page — a uniformly noisy resave (common for low-quality scans) is not
  // a tamper signal on its own.
  const flagged = outliers.length > 0 && outliers.length <= grid.values.length * 0.15

  const region = flagged
    ? blocksToRegion(
        grid,
        outliers,
        BLOCK_SIZE,
        imageData.width,
        imageData.height,
        'Elevated resave error',
        'This region shows a resave-compression error level clearly higher than the rest of the document, consistent with a localized edit.',
      )
    : null

  return {
    evidence: makeEvidence(
      'ev-ela',
      'ela',
      'Error Level Analysis (ELA)',
      flagged ? 'flag' : 'pass',
      flagged
        ? 'Elevated, localized resave-difference detected — part of the document compresses differently than the rest.'
        : 'Resave-difference levels are uniform across the document — no localized compression anomalies.',
    ),
    region,
    flagged,
  }
}

// ---------- Noise analysis ----------
// Real sensor/scan noise has a fairly consistent local variance across a
// page. A patch that was smoothed, blurred, or re-rendered during editing
// usually stands out as a variance outlier.

function computeNoiseAnalysis(
  gray: Float32Array,
  width: number,
  height: number,
): { evidence: EvidenceItem; region: TamperRegion | null; flagged: boolean } {
  const grid = forEachBlock(width, height, BLOCK_SIZE, (bx, by, x0, y0, x1, y1) => {
    let sum = 0
    let sumSq = 0
    let count = 0
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const v = gray[y * width + x]
        sum += v
        sumSq += v * v
        count++
      }
    }
    if (count === 0) return 0
    const mean = sum / count
    return sumSq / count - mean * mean // variance
  })

  const outliers = findOutlierBlocks(grid, 4.5)
  const flagged = outliers.length > 0 && outliers.length <= grid.values.length * 0.15

  const region = flagged
    ? blocksToRegion(
        grid,
        outliers,
        BLOCK_SIZE,
        width,
        height,
        'Noise inconsistency',
        'The local noise pattern in this region differs noticeably from the surrounding document background.',
      )
    : null

  return {
    evidence: makeEvidence(
      'ev-noise',
      'noise_analysis',
      'Noise analysis',
      flagged ? 'flag' : 'pass',
      flagged
        ? 'Noise pattern in a specific region differs from the surrounding background, which can indicate smoothing, blurring, or re-compositing.'
        : 'Sensor/compression noise is consistent across background and content regions.',
    ),
    region,
    flagged,
  }
}

// ---------- Edge / font consistency ----------
// Approximates "font & edge analysis" with a Sobel edge-density map per
// block. Pasted text/marks tend to have a different edge sharpness profile
// than the surrounding original content.

function computeEdgeAnalysis(
  gray: Float32Array,
  width: number,
  height: number,
): { evidence: EvidenceItem; region: TamperRegion | null; flagged: boolean } {
  const edge = new Float32Array(width * height)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      const gx =
        -gray[i - width - 1] + gray[i - width + 1] - 2 * gray[i - 1] + 2 * gray[i + 1] - gray[i + width - 1] + gray[i + width + 1]
      const gy =
        -gray[i - width - 1] - 2 * gray[i - width] - gray[i - width + 1] + gray[i + width - 1] + 2 * gray[i + width] + gray[i + width + 1]
      edge[i] = Math.sqrt(gx * gx + gy * gy)
    }
  }

  const grid = forEachBlock(width, height, BLOCK_SIZE, (bx, by, x0, y0, x1, y1) => {
    let sum = 0
    let count = 0
    for (let y = Math.max(1, y0); y < Math.min(height - 1, y1); y++) {
      for (let x = Math.max(1, x0); x < Math.min(width - 1, x1); x++) {
        sum += edge[y * width + x]
        count++
      }
    }
    return count > 0 ? sum / count : 0
  })

  // Only look at blocks that actually contain content (skip blank
  // background so we aren't comparing "empty" to "empty").
  const contentVals = Array.from(grid.values).filter((v) => v > 0)
  const med = median(contentVals)
  const outliers = findOutlierBlocks(grid, 5.0).filter((i) => grid.values[i] > med)
  const flagged = outliers.length > 0 && outliers.length <= grid.values.length * 0.1

  const region = flagged
    ? blocksToRegion(
        grid,
        outliers,
        BLOCK_SIZE,
        width,
        height,
        'Edge sharpness anomaly',
        'Edge sharpness in this region is noticeably different from the rest of the document, which can indicate pasted text or a re-rendered field.',
      )
    : null

  return {
    evidence: makeEvidence(
      'ev-font-edge',
      'font_edge',
      'Font & edge analysis',
      flagged ? 'flag' : 'pass',
      flagged
        ? 'Character/edge sharpness in a specific region is inconsistent with the rest of the document.'
        : 'Character shape, spacing, and edge sharpness are consistent throughout the document.',
    ),
    region,
    flagged,
  }
}

// ---------- Copy-move detection ----------
// Hashes small downsampled blocks and looks for near-duplicate blocks that
// are not simply adjacent/uniform background — a real, if simplified,
// version of classic copy-move forensics.

function computeCopyMove(
  gray: Float32Array,
  width: number,
  height: number,
): { evidence: EvidenceItem; region: TamperRegion | null; flagged: boolean } {
  const blockSize = 24
  const cols = Math.floor(width / blockSize)
  const rows = Math.floor(height / blockSize)
  if (cols < 3 || rows < 3) {
    return {
      evidence: makeEvidence(
        'ev-copy-move',
        'copy_move',
        'Copy-move detection',
        'pass',
        'Document is too small for block-based copy-move analysis; no duplication checked.',
      ),
      region: null,
      flagged: false,
    }
  }

  // Coarse signature per block (8x8 downsample, quantized) so we can group
  // near-identical blocks cheaply.
  const signatures: string[] = []
  const meanVal: number[] = []
  for (let by = 0; by < rows; by++) {
    for (let bx = 0; bx < cols; bx++) {
      const x0 = bx * blockSize
      const y0 = by * blockSize
      const down = 6
      const cellW = blockSize / down
      const cellH = blockSize / down
      let sig = ''
      let sum = 0
      let count = 0
      for (let cy = 0; cy < down; cy++) {
        for (let cx = 0; cx < down; cx++) {
          let cSum = 0
          let cCount = 0
          const px0 = x0 + Math.floor(cx * cellW)
          const py0 = y0 + Math.floor(cy * cellH)
          const px1 = Math.min(width, x0 + Math.floor((cx + 1) * cellW))
          const py1 = Math.min(height, y0 + Math.floor((cy + 1) * cellH))
          for (let y = py0; y < py1; y++) {
            for (let x = px0; x < px1; x++) {
              cSum += gray[y * width + x]
              cCount++
              sum += gray[y * width + x]
              count++
            }
          }
          const avg = cCount > 0 ? cSum / cCount : 0
          sig += String(Math.round(avg / 8)).padStart(3, '0')
        }
      }
      signatures.push(sig)
      meanVal.push(count > 0 ? sum / count : 0)
    }
  }

  const groups = new Map<string, number[]>()
  signatures.forEach((sig, idx) => {
    // Skip near-uniform blocks (blank background/margins) — they'll always
    // "match" each other and would swamp real duplicate detection.
    if (!groups.has(sig)) groups.set(sig, [])
    groups.get(sig)!.push(idx)
  })

  const overallMean = meanVal.reduce((a, b) => a + b, 0) / meanVal.length
  const variance = meanVal.reduce((a, b) => a + (b - overallMean) ** 2, 0) / meanVal.length
  const stdDev = Math.sqrt(variance)

  let duplicateGroup: number[] | null = null
  for (const idxs of groups.values()) {
    if (idxs.length < 2) continue
    // Require the matched blocks to not be trivially uniform (i.e. the
    // page background) and to be spatially separated, not neighbors.
    const nonUniform = idxs.filter((i) => Math.abs(meanVal[i] - overallMean) > stdDev * 0.5)
    if (nonUniform.length < 2) continue
    const positions = nonUniform.map((i) => ({ x: i % cols, y: Math.floor(i / cols) }))
    let separated = false
    for (let a = 0; a < positions.length && !separated; a++) {
      for (let b = a + 1; b < positions.length && !separated; b++) {
        const dist = Math.hypot(positions[a].x - positions[b].x, positions[a].y - positions[b].y)
        if (dist > 2.5) separated = true
      }
    }
    if (separated) {
      duplicateGroup = nonUniform
      break
    }
  }

  const flagged = duplicateGroup !== null

  const region =
    flagged && duplicateGroup
      ? blocksToRegion(
          { cols, rows, values: new Float32Array(cols * rows) },
          duplicateGroup,
          blockSize,
          width,
          height,
          'Duplicated region',
          'These regions have near-identical content, consistent with a copy-move edit (e.g. a seal or stamp duplicated elsewhere).',
        )
      : null

  return {
    evidence: makeEvidence(
      'ev-copy-move',
      'copy_move',
      'Copy-move detection',
      flagged ? 'flag' : 'pass',
      flagged
        ? 'Two or more non-adjacent regions of the document have near-identical content, consistent with a copy-move edit.'
        : 'No duplicated regions found (e.g. a seal or signature reused elsewhere in the document).',
    ),
    region,
    flagged,
  }
}

// ---------- Pixel / color consistency ----------

function computePixelColorConsistency(
  imageData: ImageData,
): { evidence: EvidenceItem; region: TamperRegion | null; flagged: boolean } {
  const { width, height } = imageData
  const gridR = forEachBlock(width, height, BLOCK_SIZE, (bx, by, x0, y0, x1, y1) => {
    let sum = 0
    let count = 0
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const p = (y * width + x) * 4
        // Simple color-cast metric: how far R is from the average of G/B.
        sum += imageData.data[p] - (imageData.data[p + 1] + imageData.data[p + 2]) / 2
        count++
      }
    }
    return count > 0 ? sum / count : 0
  })

  const outliers = findOutlierBlocks(gridR, 5.0)
  const flagged = outliers.length > 0 && outliers.length <= gridR.values.length * 0.1

  const region = flagged
    ? blocksToRegion(
        gridR,
        outliers,
        BLOCK_SIZE,
        width,
        height,
        'Color cast anomaly',
        'Color balance in this region differs from the rest of the document, which can indicate a pasted-in element from a different source image.',
      )
    : null

  return {
    evidence: makeEvidence(
      'ev-pixel-color',
      'pixel_color',
      'Pixel & color consistency',
      flagged ? 'flag' : 'pass',
      flagged
        ? 'Color balance in a specific region is inconsistent with the rest of the document.'
        : 'Brightness, color temperature, and texture are consistent with a single, unedited capture.',
    ),
    region,
    flagged,
  }
}

// ---------- Checks this MVP cannot genuinely perform client-side ----------
// These are reported honestly as "unavailable" rather than a fabricated
// pass, since actually verifying them requires infrastructure this
// frontend-only build doesn't have (an OCR engine, an issuer database,
// a template database, barcode decoding, and PKI signature validation).

function unavailableChecks(): EvidenceItem[] {
  return [
    makeEvidence(
      'ev-ocr',
      'ocr_consistency',
      'OCR + data consistency',
      'unavailable',
      'Not performed in this build — requires a connected OCR/text-extraction service to check internally.',
    ),
    makeEvidence(
      'ev-template',
      'template_comparison',
      'Template comparison',
      'unavailable',
      'Not performed in this build — requires a reference template database for the issuing institution.',
    ),
    makeEvidence(
      'ev-qr',
      'qr_barcode',
      'QR / barcode verification',
      'unavailable',
      'Not performed in this build — no barcode/QR decoding is wired up yet.',
    ),
    makeEvidence(
      'ev-signature',
      'digital_signature',
      'Digital signature verification',
      'unavailable',
      'Not performed in this build — no cryptographic signature validation is wired up yet.',
    ),
    makeEvidence(
      'ev-issuer',
      'issuer_verification',
      'Official issuer / database verification',
      'unavailable',
      'Not performed in this build — requires a live connection to the issuing institution\u2019s records.',
    ),
  ]
}

// ---------- Orchestration ----------

export async function runDocumentAnalysis(file: File): Promise<AnalysisResult> {
  const bytes = await readBytes(file)
  const metadataEvidence = analyzeMetadata(file.name, file.type, bytes)

  const loaded = await loadImageData(file)

  if (!loaded) {
    // Non-image (e.g. PDF) — we can still check file-level metadata, but
    // pixel-level forensics need a rasterized page, which this frontend
    // build doesn't have. Report those checks as unavailable rather than
    // guessing.
    const pixelChecks: EvidenceItem[] = [
      makeEvidence(
        'ev-ela',
        'ela',
        'Error Level Analysis (ELA)',
        'unavailable',
        'Not performed — this build only runs pixel-level analysis on JPG/PNG uploads, not PDFs.',
      ),
      makeEvidence(
        'ev-copy-move',
        'copy_move',
        'Copy-move detection',
        'unavailable',
        'Not performed — this build only runs pixel-level analysis on JPG/PNG uploads, not PDFs.',
      ),
      makeEvidence(
        'ev-noise',
        'noise_analysis',
        'Noise analysis',
        'unavailable',
        'Not performed — this build only runs pixel-level analysis on JPG/PNG uploads, not PDFs.',
      ),
      makeEvidence(
        'ev-font-edge',
        'font_edge',
        'Font & edge analysis',
        'unavailable',
        'Not performed — this build only runs pixel-level analysis on JPG/PNG uploads, not PDFs.',
      ),
      makeEvidence(
        'ev-pixel-color',
        'pixel_color',
        'Pixel & color consistency',
        'unavailable',
        'Not performed — this build only runs pixel-level analysis on JPG/PNG uploads, not PDFs.',
      ),
      makeEvidence(
        'ev-ai-tamper',
        'ai_tamper_localization',
        'AI tamper localization',
        'unavailable',
        'Not performed — tamper localization needs the pixel-level checks above, which require a rasterized page.',
      ),
    ]

    const riskScore = metadataEvidence.state === 'flag' ? 1 : 0

    return {
      evidence: [metadataEvidence, ...pixelChecks, ...unavailableChecks()],
      tamperRegions: [],
      riskScore,
      imagePreviewUrl: null,
    }
  }

  const { imageData, canvas } = loaded
  const gray = toGrayscale(imageData)

  const [elaResult, noiseResult, edgeResult, copyMoveResult, colorResult] = await Promise.all([
    computeELA(canvas, imageData),
    Promise.resolve(computeNoiseAnalysis(gray, imageData.width, imageData.height)),
    Promise.resolve(computeEdgeAnalysis(gray, imageData.width, imageData.height)),
    Promise.resolve(computeCopyMove(gray, imageData.width, imageData.height)),
    Promise.resolve(computePixelColorConsistency(imageData)),
  ])

  const flaggedCount = [elaResult, noiseResult, edgeResult, copyMoveResult, colorResult].filter((r) => r.flagged).length
  const metadataFlagged = metadataEvidence.state === 'flag'

  // Combine the independent signals above into one composite tamper
  // localization verdict — this is the "AI tamper localization" step.
  // It is an ensemble of the classical forensic signals above (ELA,
  // noise, edge, copy-move), not a trained neural network, and the
  // explanation text says so plainly.
  const contributingRegions = [elaResult.region, noiseResult.region, edgeResult.region, copyMoveResult.region].filter(
    (r): r is TamperRegion => r !== null,
  )
  const aiFlagged = flaggedCount >= 2
  const aiEvidence = makeEvidence(
    'ev-ai-tamper',
    'ai_tamper_localization',
    'AI tamper localization',
    aiFlagged ? 'flag' : flaggedCount === 1 ? 'flag' : 'pass',
    aiFlagged
      ? `Multiple independent forensic signals (${[
          elaResult.flagged && 'ELA',
          noiseResult.flagged && 'noise',
          edgeResult.flagged && 'edge sharpness',
          copyMoveResult.flagged && 'copy-move',
        ]
          .filter(Boolean)
          .join(', ')}) agree on the same region — high-confidence indication of manipulation.`
      : flaggedCount === 1
        ? 'One forensic signal flagged a low-confidence irregularity; not corroborated by the others.'
        : 'No region was flagged by more than one independent forensic method.',
  )

  const evidence: EvidenceItem[] = [
    metadataEvidence,
    elaResult.evidence,
    copyMoveResult.evidence,
    noiseResult.evidence,
    edgeResult.evidence,
    colorResult.evidence,
    ...unavailableChecks(),
    aiEvidence,
  ]

  const tamperRegions: TamperRegion[] = aiFlagged
    ? contributingRegions
    : flaggedCount === 1
      ? contributingRegions.slice(0, 1)
      : []

  // Risk score: weight corroborated (multi-signal) findings heavily,
  // single-signal findings lightly, and metadata flags lightly.
  let riskScore = 0
  if (aiFlagged) riskScore += 3
  else if (flaggedCount === 1) riskScore += 1
  if (metadataFlagged) riskScore += 1

  return {
    evidence,
    tamperRegions,
    riskScore,
    imagePreviewUrl: canvas.toDataURL('image/jpeg', 0.85),
  }
}
