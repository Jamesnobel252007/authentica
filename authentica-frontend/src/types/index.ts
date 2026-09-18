// ---------- Auth ----------

export type UserRole = 'Admin' | 'Reviewer' | 'Viewer'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  orgName: string
}

// ---------- Verification lifecycle ----------

export type VerificationStatus = 'verified' | 'needs_review' | 'high_risk'

// Every document is run through the full method suite below — there is no
// document-type selection step in the UI. "certificate" is the only type
// this MVP models sample data for.
export type DocumentType = 'certificate'

// The 12 forensic verification methods, run in pipeline order for every
// upload. Nothing is skipped based on file type.
export type EvidenceCategory =
  | 'image_metadata'
  | 'ela'
  | 'copy_move'
  | 'noise_analysis'
  | 'font_edge'
  | 'pixel_color'
  | 'ocr_consistency'
  | 'template_comparison'
  | 'qr_barcode'
  | 'digital_signature'
  | 'issuer_verification'
  | 'ai_tamper_localization'

// A progress step maps 1:1 to a method category, plus a "received" step
// at the very start of the pipeline.
export type ProgressStepId = 'received' | EvidenceCategory

export type ProgressStepState = 'pending' | 'active' | 'complete'

export interface ProgressStep {
  id: ProgressStepId
  label: string
  state: ProgressStepState
}

// ---------- Evidence ----------

export type EvidenceState = 'pass' | 'flag' | 'unavailable'

export interface EvidenceItem {
  id: string
  category: EvidenceCategory
  label: string
  state: EvidenceState
  explanation: string
}

export interface TamperRegion {
  id: string
  label: string
  // percentage-based bounding box so it scales with the preview image
  x: number
  y: number
  width: number
  height: number
  explanation: string
}

export interface ExtractedInfo {
  name?: string
  idNumber?: string
  institution?: string
  course?: string
  issueDate?: string
  marks?: string
  documentNumber?: string
}

// ---------- Verification record ----------

export interface VerificationSummary {
  id: string
  documentName: string
  documentType: DocumentType
  status: VerificationStatus
  uploadedBy: string
  createdAt: string // ISO date
}

export interface VerificationDetail extends VerificationSummary {
  reasonSummary: string
  extractedInfo: ExtractedInfo
  evidence: EvidenceItem[]
  tamperRegions: TamperRegion[]
  previewImageLabel: string
  // Actual rendered preview of the analyzed page, when one was produced
  // (image uploads only — PDFs fall back to the label placeholder).
  previewImageUrl?: string
}

export interface DashboardStats {
  total: number
  verified: number
  needsReview: number
  highRisk: number
}

// ---------- Settings / audit ----------

export interface TeamMember {
  id: string
  name: string
  email: string
  role: UserRole
  status: 'active' | 'invited'
}

export interface AuditLogEntry {
  id: string
  actor: string
  action: string
  target: string
  timestamp: string
}
