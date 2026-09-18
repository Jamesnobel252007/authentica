import type {
  AuditLogEntry,
  DashboardStats,
  ProgressStep,
  TeamMember,
  VerificationSummary,
} from '@/types'
import { mockAuditLog, mockTeamMembers, mockVerifications } from './mockData'

// Temporary mock data support for Dashboard / History / Team / Audit UI.
// Real document verification is handled by:
// UploadPage → api.ts → Node backend → Python AI engine → MongoDB.

export const PROGRESS_STEP_DEFINITIONS: {
  id: ProgressStep['id']
  label: string
}[] = [
  { id: 'received', label: 'Document received' },
  { id: 'image_metadata', label: 'Document quality & metadata check' },
  { id: 'ela', label: 'Forensic image analysis' },
  { id: 'copy_move', label: 'Copy-move analysis' },
  { id: 'noise_analysis', label: 'Noise analysis' },
  { id: 'font_edge', label: 'Font & edge analysis' },
  { id: 'pixel_color', label: 'Pixel & color consistency' },
  { id: 'ocr_consistency', label: 'OCR & data consistency' },
  { id: 'template_comparison', label: 'Template comparison' },
  { id: 'qr_barcode', label: 'QR / barcode verification' },
  { id: 'digital_signature', label: 'Digital signature verification' },
  { id: 'issuer_verification', label: 'Issuer verification' },
  { id: 'ai_tamper_localization', label: 'AI tamper localization' },
]

function delay<T>(value: T, ms = 400): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}

function toSummary(
  verification: (typeof mockVerifications)[number],
): VerificationSummary {
  const {
    id,
    documentName,
    documentType,
    status,
    uploadedBy,
    createdAt,
  } = verification

  return {
    id,
    documentName,
    documentType,
    status,
    uploadedBy,
    createdAt,
  }
}

// -----------------------------------------------------------------------------
// Temporary mock-data functions
// Used by Dashboard / History until corresponding backend endpoints exist.
// -----------------------------------------------------------------------------

export async function getDashboardStats(): Promise<DashboardStats> {
  await delay(null)

  const total = mockVerifications.length
  const verified = mockVerifications.filter(
    (v) => v.status === 'verified',
  ).length
  const needsReview = mockVerifications.filter(
    (v) => v.status === 'needs_review',
  ).length
  const highRisk = mockVerifications.filter(
    (v) => v.status === 'high_risk',
  ).length

  return {
    total,
    verified,
    needsReview,
    highRisk,
  }
}

export async function listVerifications(): Promise<VerificationSummary[]> {
  await delay(null)

  return [...mockVerifications]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime(),
    )
    .map(toSummary)
}

export async function getRecentVerifications(
  limit = 5,
): Promise<VerificationSummary[]> {
  const all = await listVerifications()
  return all.slice(0, limit)
}

export async function getTeamMembers(): Promise<TeamMember[]> {
  await delay(null)
  return mockTeamMembers
}

export async function getAuditLog(): Promise<AuditLogEntry[]> {
  await delay(null)
  return mockAuditLog
}