import type {
  AuditLogEntry,
  EvidenceItem,
  TamperRegion,
  TeamMember,
  VerificationDetail,
  VerificationStatus,
} from '@/types'

function daysAgo(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString()
}

// All 12 methods, run for every document regardless of type. Baseline is a
// clean pass; buildEvidence() below flags specific methods based on status.
function baselineEvidence(): EvidenceItem[] {
  return [
    {
      id: 'ev-image-metadata',
      category: 'image_metadata',
      label: 'Image quality & metadata',
      state: 'pass',
      explanation: 'File metadata is consistent with a direct scan; no editing-software fingerprints found.',
    },
    {
      id: 'ev-ela',
      category: 'ela',
      label: 'Error Level Analysis (ELA)',
      state: 'pass',
      explanation: 'Resave-difference levels are uniform across the document — no localized compression anomalies.',
    },
    {
      id: 'ev-copy-move',
      category: 'copy_move',
      label: 'Copy-move detection',
      state: 'pass',
      explanation: 'No duplicated regions found (e.g. a seal or signature reused elsewhere in the document).',
    },
    {
      id: 'ev-noise',
      category: 'noise_analysis',
      label: 'Noise analysis',
      state: 'pass',
      explanation: 'Sensor/compression noise is consistent across background and text regions.',
    },
    {
      id: 'ev-font-edge',
      category: 'font_edge',
      label: 'Font & edge analysis',
      state: 'pass',
      explanation: 'Character shape, spacing, stroke thickness, and edge sharpness match throughout.',
    },
    {
      id: 'ev-pixel-color',
      category: 'pixel_color',
      label: 'Pixel & color consistency',
      state: 'pass',
      explanation: 'Brightness, color temperature, and texture are consistent with a single, unedited capture.',
    },
    {
      id: 'ev-ocr',
      category: 'ocr_consistency',
      label: 'OCR + data consistency',
      state: 'pass',
      explanation: 'Extracted text is internally consistent — dates, ID format, and name all check out.',
    },
    {
      id: 'ev-template',
      category: 'template_comparison',
      label: 'Template comparison',
      state: 'pass',
      explanation: 'Logo position, margins, font, and field layout match the verified issuer template.',
    },
    {
      id: 'ev-qr',
      category: 'qr_barcode',
      label: 'QR / barcode verification',
      state: 'unavailable',
      explanation: 'This document does not include a scannable QR code or barcode.',
    },
    {
      id: 'ev-signature',
      category: 'digital_signature',
      label: 'Digital signature verification',
      state: 'unavailable',
      explanation: 'No embedded digital signature was present to validate.',
    },
    {
      id: 'ev-issuer',
      category: 'issuer_verification',
      label: 'Official issuer / database verification',
      state: 'pass',
      explanation: 'A matching record was found with the issuing institution for this certificate number.',
    },
    {
      id: 'ev-ai-tamper',
      category: 'ai_tamper_localization',
      label: 'AI tamper localization',
      state: 'pass',
      explanation: 'No regions were flagged by the tamper-localization model above the confidence threshold.',
    },
  ]
}

function patch(items: EvidenceItem[], id: string, changes: Partial<EvidenceItem>): EvidenceItem[] {
  return items.map((item) => (item.id === id ? { ...item, ...changes } : item))
}

function buildEvidence(status: VerificationStatus): EvidenceItem[] {
  let items = baselineEvidence()

  if (status === 'needs_review') {
    items = patch(items, 'ev-font-edge', {
      state: 'flag',
      explanation: 'The marks field uses a font weight slightly inconsistent with the rest of the document.',
    })
    items = patch(items, 'ev-ai-tamper', {
      state: 'flag',
      explanation: 'The tamper-localization model flagged low-confidence irregularity near the marks field.',
    })
  }

  if (status === 'high_risk') {
    items = patch(items, 'ev-ela', {
      state: 'flag',
      explanation: 'Elevated resave-difference detected around the marks field, consistent with a pasted edit.',
    })
    items = patch(items, 'ev-noise', {
      state: 'flag',
      explanation: 'Noise pattern near the marks field differs from the surrounding background.',
    })
    items = patch(items, 'ev-font-edge', {
      state: 'flag',
      explanation: 'Character edges in the marks field are noticeably softer than the rest of the document.',
    })
    items = patch(items, 'ev-ocr', {
      state: 'flag',
      explanation: 'Extracted marks do not align with the grading scale used elsewhere in the document.',
    })
    items = patch(items, 'ev-ai-tamper', {
      state: 'flag',
      explanation: 'High-confidence manipulation region localized around the marks field and institution seal.',
    })
  }

  return items
}

function buildTamperRegions(status: VerificationStatus): TamperRegion[] {
  if (status === 'high_risk') {
    return [
      {
        id: 'region-marks',
        label: 'Marks field',
        x: 58,
        y: 61,
        width: 28,
        height: 8,
        explanation: 'Potential manipulation detected near the marks field — pixel density differs from surrounding text.',
      },
      {
        id: 'region-seal',
        label: 'Institution seal',
        x: 10,
        y: 78,
        width: 16,
        height: 14,
        explanation: 'Seal edges show slight blurring inconsistent with the rest of the print.',
      },
    ]
  }
  if (status === 'needs_review') {
    return [
      {
        id: 'region-marks',
        label: 'Marks field',
        x: 58,
        y: 61,
        width: 28,
        height: 8,
        explanation: 'Font weight in this field differs slightly from the rest of the document. Not conclusive on its own.',
      },
    ]
  }
  return []
}

interface SeedInput {
  id: string
  documentName: string
  status: VerificationStatus
  uploadedBy: string
  daysAgoCreated: number
  name: string
  idNumber: string
  institution: string
  course: string
  issueDate: string
  marks: string
}

const seeds: SeedInput[] = [
  {
    id: 'ver-1001',
    documentName: 'B.Tech_Provisional_Certificate.pdf',
    status: 'verified',
    uploadedBy: 'A. Meera',
    daysAgoCreated: 0,
    name: 'Meera Anand',
    idNumber: 'REG-2021-04521',
    institution: 'Syed Ammal Engineering College',
    course: 'B.Tech, Computer Science & Business Systems',
    issueDate: '2025-06-12',
    marks: 'CGPA 8.62',
  },
  {
    id: 'ver-1002',
    documentName: 'Diploma_Mechanical_ScanCopy.jpg',
    status: 'needs_review',
    uploadedBy: 'R. Kumar',
    daysAgoCreated: 1,
    name: 'Kumar Ravi',
    idNumber: 'REG-2019-11983',
    institution: 'State Polytechnic College',
    course: 'Diploma, Mechanical Engineering',
    issueDate: '2022-05-03',
    marks: '78.4%',
  },
  {
    id: 'ver-1003',
    documentName: 'MBA_Marksheet_Sem4.pdf',
    status: 'high_risk',
    uploadedBy: 'S. Priya',
    daysAgoCreated: 2,
    name: 'Priya Selvam',
    idNumber: 'REG-2020-07734',
    institution: 'Anna Business School',
    course: 'MBA, Finance',
    issueDate: '2023-11-18',
    marks: '9.1 GPA',
  },
  {
    id: 'ver-1004',
    documentName: 'HighSchool_Transfer_Certificate.png',
    status: 'verified',
    uploadedBy: 'A. Meera',
    daysAgoCreated: 3,
    name: 'Divya Shankar',
    idNumber: 'REG-2016-00291',
    institution: 'Government Higher Secondary School',
    course: 'Higher Secondary, Science',
    issueDate: '2018-04-22',
    marks: '92.0%',
  },
  {
    id: 'ver-1005',
    documentName: 'PhD_Provisional_Award.pdf',
    status: 'verified',
    uploadedBy: 'N. Farook',
    daysAgoCreated: 5,
    name: 'Farook Nizam',
    idNumber: 'REG-2015-88213',
    institution: 'Anna University',
    course: 'PhD, Computer Science',
    issueDate: '2024-01-09',
    marks: 'Awarded',
  },
  {
    id: 'ver-1006',
    documentName: 'Diploma_Civil_Engineering.pdf',
    status: 'needs_review',
    uploadedBy: 'R. Kumar',
    daysAgoCreated: 6,
    name: 'Ilamaran K.',
    idNumber: 'REG-2018-34210',
    institution: 'State Polytechnic College',
    course: 'Diploma, Civil Engineering',
    issueDate: '2021-06-30',
    marks: '81.2%',
  },
  {
    id: 'ver-1007',
    documentName: 'BSc_Nursing_Certificate.jpg',
    status: 'high_risk',
    uploadedBy: 'S. Priya',
    daysAgoCreated: 8,
    name: 'Fathima Zohra',
    idNumber: 'REG-2017-56142',
    institution: 'City College of Nursing',
    course: 'B.Sc, Nursing',
    issueDate: '2020-09-14',
    marks: '74.9%',
  },
  {
    id: 'ver-1008',
    documentName: 'MTech_ProvisionalDegree.pdf',
    status: 'verified',
    uploadedBy: 'N. Farook',
    daysAgoCreated: 11,
    name: 'Vignesh Rao',
    idNumber: 'REG-2019-99887',
    institution: 'Syed Ammal Engineering College',
    course: 'M.Tech, VLSI Design',
    issueDate: '2023-07-27',
    marks: 'CGPA 9.02',
  },
]

export const mockVerifications: VerificationDetail[] = seeds.map((s) => ({
  id: s.id,
  documentName: s.documentName,
  documentType: 'certificate',
  status: s.status,
  uploadedBy: s.uploadedBy,
  createdAt: daysAgo(s.daysAgoCreated),
  reasonSummary:
    s.status === 'verified'
      ? 'All 12 verification methods passed. No signs of tampering or template mismatch were found.'
      : s.status === 'needs_review'
        ? 'Most checks passed, but one or two methods flagged a low-confidence inconsistency. Human review recommended.'
        : 'Multiple independent methods flagged tampering near the marks field and institution seal.',
  extractedInfo: {
    name: s.name,
    idNumber: s.idNumber,
    institution: s.institution,
    course: s.course,
    issueDate: s.issueDate,
    marks: s.marks,
    documentNumber: s.idNumber,
  },
  evidence: buildEvidence(s.status),
  tamperRegions: buildTamperRegions(s.status),
  previewImageLabel: s.documentName,
}))

export const mockTeamMembers: TeamMember[] = [
  { id: 'u-1', name: 'A. Meera', email: 'meera@orgmail.com', role: 'Admin', status: 'active' },
  { id: 'u-2', name: 'R. Kumar', email: 'kumar@orgmail.com', role: 'Reviewer', status: 'active' },
  { id: 'u-3', name: 'S. Priya', email: 'priya@orgmail.com', role: 'Reviewer', status: 'active' },
  { id: 'u-4', name: 'N. Farook', email: 'farook@orgmail.com', role: 'Viewer', status: 'invited' },
]

export const mockAuditLog: AuditLogEntry[] = [
  { id: 'a-1', actor: 'A. Meera', action: 'Uploaded document', target: 'B.Tech_Provisional_Certificate.pdf', timestamp: daysAgo(0) },
  { id: 'a-2', actor: 'S. Priya', action: 'Viewed report', target: 'MBA_Marksheet_Sem4.pdf', timestamp: daysAgo(1) },
  { id: 'a-3', actor: 'R. Kumar', action: 'Uploaded document', target: 'Diploma_Civil_Engineering.pdf', timestamp: daysAgo(2) },
  { id: 'a-4', actor: 'A. Meera', action: 'Invited team member', target: 'farook@orgmail.com', timestamp: daysAgo(9) },
  { id: 'a-5', actor: 'N. Farook', action: 'Viewed report', target: 'PhD_Provisional_Award.pdf', timestamp: daysAgo(4) },
]

export { baselineEvidence, buildEvidence, buildTamperRegions }
