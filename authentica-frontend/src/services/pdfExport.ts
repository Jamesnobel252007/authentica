import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type {
  VerificationDetail,
  EvidenceState,
} from '@/types'

function getStatusLabel(
  status: VerificationDetail['status']
): string {
  switch (status) {
    case 'verified':
      return 'VERIFIED'

    case 'high_risk':
      return 'HIGH RISK'

    case 'needs_review':
    default:
      return 'NEEDS REVIEW'
  }
}

function getEvidenceStateLabel(
  state: EvidenceState
): string {
  switch (state) {
    case 'pass':
      return 'PASS'

    case 'flag':
      return 'FLAGGED'

    case 'unavailable':
    default:
      return 'UNAVAILABLE'
  }
}

function formatDate(date: string): string {
  if (!date) return 'Not available'

  const parsed = new Date(date)

  if (Number.isNaN(parsed.getTime())) {
    return date
  }

  return parsed.toLocaleString()
}

function safeFileName(name: string): string {
  return name
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9-_]/g, '_')
    .slice(0, 80)
}

export function downloadVerificationPdf(
  record: VerificationDetail
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()

  const margin = 15
  let y = 18

  // --------------------------------------------------
  // HEADER
  // --------------------------------------------------

  doc.setFontSize(22)
  doc.setFont('helvetica', 'bold')
  doc.text('Authentica', margin, y)

  y += 8

  doc.setFontSize(14)
  doc.setFont('helvetica', 'normal')
  doc.text('Document Verification Report', margin, y)

  y += 10

  doc.setDrawColor(180, 180, 180)
  doc.line(margin, y, pageWidth - margin, y)

  y += 10

  // --------------------------------------------------
  // DOCUMENT INFORMATION
  // --------------------------------------------------

  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.text('Document Information', margin, y)

  y += 7

  autoTable(doc, {
    startY: y,
    margin: {
      left: margin,
      right: margin,
    },
    theme: 'grid',
    styles: {
      fontSize: 9,
      cellPadding: 3,
      overflow: 'linebreak',
    },
    headStyles: {
      fontStyle: 'bold',
    },
    columnStyles: {
      0: {
        cellWidth: 45,
      },
      1: {
        cellWidth: 130,
      },
    },
    head: [['Field', 'Value']],
    body: [
      ['Document', record.documentName],
      ['Document ID', record.id],
      ['Document Type', record.documentType],
      ['Status', getStatusLabel(record.status)],
      ['Uploaded By', record.uploadedBy],
      ['Created At', formatDate(record.createdAt)],
    ],
  })

  y =
    (doc as jsPDF & {
      lastAutoTable?: {
        finalY: number
      }
    }).lastAutoTable?.finalY ?? y + 45

  y += 12

  // --------------------------------------------------
  // SUMMARY
  // --------------------------------------------------

  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.text('Verification Summary', margin, y)

  y += 7

  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')

  const summaryLines = doc.splitTextToSize(
    record.reasonSummary || 'No summary available.',
    pageWidth - margin * 2
  )

  doc.text(summaryLines, margin, y)

  y += summaryLines.length * 4.5 + 8

  // --------------------------------------------------
  // EVIDENCE COUNTS
  // --------------------------------------------------

  const passed = record.evidence.filter(
    (item) => item.state === 'pass'
  ).length

  const flagged = record.evidence.filter(
    (item) => item.state === 'flag'
  ).length

  const unavailable = record.evidence.filter(
    (item) => item.state === 'unavailable'
  ).length

  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.text('Evidence Overview', margin, y)

  y += 7

  autoTable(doc, {
    startY: y,
    margin: {
      left: margin,
      right: margin,
    },
    theme: 'grid',
    styles: {
      fontSize: 9,
      cellPadding: 3,
    },
    head: [
      ['Total Checks', 'Passed', 'Flagged', 'Unavailable'],
    ],
    body: [
      [
        String(record.evidence.length),
        String(passed),
        String(flagged),
        String(unavailable),
      ],
    ],
  })

  y =
    (doc as jsPDF & {
      lastAutoTable?: {
        finalY: number
      }
    }).lastAutoTable?.finalY ?? y + 20

  y += 12

  // --------------------------------------------------
  // EXTRACTED INFORMATION
  // --------------------------------------------------

  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.text('Extracted Information', margin, y)

  y += 7

  const info = record.extractedInfo

  const extractedRows = [
    ['Name', info.name || 'Not available'],
    ['ID Number', info.idNumber || 'Not available'],
    ['Institution', info.institution || 'Not available'],
    ['Course', info.course || 'Not available'],
    ['Issue Date', info.issueDate || 'Not available'],
    ['Marks', info.marks || 'Not available'],
    [
      'Document Number',
      info.documentNumber || 'Not available',
    ],
  ]

  autoTable(doc, {
    startY: y,
    margin: {
      left: margin,
      right: margin,
    },
    theme: 'grid',
    styles: {
      fontSize: 9,
      cellPadding: 3,
      overflow: 'linebreak',
    },
    columnStyles: {
      0: {
        cellWidth: 45,
      },
      1: {
        cellWidth: 130,
      },
    },
    head: [['Field', 'Extracted Value']],
    body: extractedRows,
  })

  y =
    (doc as jsPDF & {
      lastAutoTable?: {
        finalY: number
      }
    }).lastAutoTable?.finalY ?? y + 50

  y += 12

  // --------------------------------------------------
  // EVIDENCE DETAILS
  // --------------------------------------------------

  doc.setFontSize(11)
  doc.setFont('helvetica', 'bold')
  doc.text('Evidence Details', margin, y)

  y += 7

  const evidenceRows = record.evidence.map(
    (item) => [
      item.label,
      getEvidenceStateLabel(item.state),
      item.explanation,
    ]
  )

  autoTable(doc, {
    startY: y,
    margin: {
      left: margin,
      right: margin,
    },
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 3,
      overflow: 'linebreak',
      valign: 'top',
    },
    columnStyles: {
      0: {
        cellWidth: 48,
      },
      1: {
        cellWidth: 27,
      },
      2: {
        cellWidth: 100,
      },
    },
    head: [
      ['Evidence Method', 'State', 'Explanation'],
    ],
    body: evidenceRows,
  })

  y =
    (doc as jsPDF & {
      lastAutoTable?: {
        finalY: number
      }
    }).lastAutoTable?.finalY ?? y + 50

  // --------------------------------------------------
  // TAMPER REGIONS
  // --------------------------------------------------

  if (record.tamperRegions.length > 0) {
    y += 12

    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.text('Potentially Suspicious Regions', margin, y)

    y += 7

    const tamperRows = record.tamperRegions.map(
      (region) => [
        region.label,
        `${region.x}%`,
        `${region.y}%`,
        `${region.width}%`,
        `${region.height}%`,
        region.explanation,
      ]
    )

    autoTable(doc, {
      startY: y,
      margin: {
        left: margin,
        right: margin,
      },
      theme: 'grid',
      styles: {
        fontSize: 7.5,
        cellPadding: 2.5,
        overflow: 'linebreak',
        valign: 'top',
      },
      head: [
        [
          'Region',
          'X',
          'Y',
          'Width',
          'Height',
          'Explanation',
        ],
      ],
      body: tamperRows,
    })
  }

  // --------------------------------------------------
  // FOOTER ON EVERY PAGE
  // --------------------------------------------------

  const totalPages = doc.getNumberOfPages()

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page)

    doc.setFontSize(7)
    doc.setFont('helvetica', 'normal')

    doc.text(
      'Authentica — Document Verification Report',
      margin,
      pageHeight - 8
    )

    doc.text(
      `Page ${page} of ${totalPages}`,
      pageWidth - margin,
      pageHeight - 8,
      {
        align: 'right',
      }
    )
  }

  // --------------------------------------------------
  // DOWNLOAD
  // --------------------------------------------------

  const filename =
    `${safeFileName(record.documentName)}-verification-report.pdf`

  doc.save(filename)
}