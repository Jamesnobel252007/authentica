const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000/api'

export interface BackendDocument {
  _id: string
  originalName: string
  fileName: string
  filePath: string
  mimeType: string
  fileSize: number
  documentType: string
  status:
    | 'uploaded'
    | 'processing'
    | 'completed'
    | 'failed'
  createdAt?: string
  updatedAt?: string
}

export interface BackendEvidence {
  type?: 'positive' | 'warning' | 'critical' | 'info'
  source?: string
  message?: string
  confidence?: number
}

export interface BackendForensics {
  ela?: {
    suspicious: boolean
    score: number
    regions?: unknown[]
  }

  copyMove?: {
    suspicious: boolean
    score: number
    regions?: unknown[]
  }

  noiseAnalysis?: {
    suspicious: boolean
    score: number
    regions?: unknown[]
  }

  metadata?: {
    suspicious: boolean
    software?: string
    createdAt?: string
    modifiedAt?: string
  }

  tamperLocalization?: {
    detected: boolean
    score: number
    heatmapPath?: string
    regions?: Array<{
      x?: number
      y?: number
      width?: number
      height?: number
      explanation?: string
    }>
  }
}

export interface BackendVerification {
  template?: {
    matched: boolean
    score: number
    mismatches?: unknown[]
  }

  qr?: {
    detected: boolean
    valid: boolean
    data?: unknown
    mismatches?: unknown[]
  }

  consistency?: {
    passed: boolean
    mismatches?: unknown[]
  }

  issuer?: {
    verified: boolean
    source?: string
    message?: string
  }
}

export interface BackendExtraction {
  text?: string

  fields?: {
    name?: string
    certificateNumber?: string
    course?: string
    institution?: string
    issueDate?: string
    expiryDate?: string
  }

  confidence?: number
}

export interface BackendAnalysis {
  _id: string

  documentId:
    | string
    | {
        _id: string
        originalName?: string
      }

  status:
    | 'queued'
    | 'processing'
    | 'completed'
    | 'failed'

  extraction?: BackendExtraction

  forensics?: BackendForensics

  verification?: BackendVerification

  riskScore?: number

  finalStatus?:
    | 'unknown'
    | 'verified'
    | 'needs_review'
    | 'high_risk'

  evidence?: BackendEvidence[]

  error?: string | null

  createdAt?: string
  updatedAt?: string
}

interface UploadDocumentResponse {
  success: boolean
  message: string
  document: BackendDocument
}

interface CreateAnalysisResponse {
  success: boolean
  message: string
  analysis: BackendAnalysis
}

interface ProcessAnalysisResponse {
  success: boolean
  message: string
  analysis: BackendAnalysis
}

interface GetAnalysisResponse {
  success: boolean
  analysis: BackendAnalysis
}

async function parseResponse<T>(
  response: Response
): Promise<T> {
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      data?.message ||
        data?.error?.message ||
        data?.detail ||
        `Request failed (${response.status})`
    )
  }

  return data as T
}

export async function uploadDocument(
  file: File
): Promise<UploadDocumentResponse> {
  const formData = new FormData()

  formData.append('document', file)

  const response = await fetch(
    `${API_BASE_URL}/documents/upload`,
    {
      method: 'POST',
      body: formData,
    }
  )

  return parseResponse<UploadDocumentResponse>(
    response
  )
}

export async function createAnalysis(
  documentId: string
): Promise<CreateAnalysisResponse> {
  const response = await fetch(
    `${API_BASE_URL}/analysis/${documentId}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    }
  )

  return parseResponse<CreateAnalysisResponse>(
    response
  )
}

export async function processAnalysis(
  analysisId: string
): Promise<ProcessAnalysisResponse> {
  const response = await fetch(
    `${API_BASE_URL}/analysis/${analysisId}/process`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    }
  )

  return parseResponse<ProcessAnalysisResponse>(
    response
  )
}

export async function getAnalysis(
  analysisId: string
): Promise<GetAnalysisResponse> {
  const response = await fetch(
    `${API_BASE_URL}/analysis/${analysisId}`
  )

  return parseResponse<GetAnalysisResponse>(
    response
  )
}