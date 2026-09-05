const mongoose = require("mongoose");
const Document = require("../models/Document");
const Analysis = require("../models/Analysis");
const {
    processDocument
} = require("../services/document/documentProcessor");
const {
    extractDocumentInformation
} = require("../services/extraction/extractionService");

const createAnalysis = async (req, res) => {
    try {
        const { documentId } = req.params;

        // 1. Validate MongoDB ID
        if (!mongoose.Types.ObjectId.isValid(documentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        // 2. Find uploaded document
        const document = await Document.findById(documentId);

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        // 3. Check whether analysis already exists
        const existingAnalysis = await Analysis.findOne({
            documentId
        });

        if (existingAnalysis) {
            return res.status(409).json({
                success: false,
                message: "Analysis already exists",
                analysis: existingAnalysis
            });
        }

        // 4. Create analysis
        const analysis = await Analysis.create({
            documentId: document._id,
            status: "queued"
        });

        // 5. Update document status
        document.status = "processing";
        await document.save();

        const processedDocument = await processDocument(document);

        console.log("Document processed:", processedDocument);
        // 6. Send response
        return res.status(201).json({
            success: true,
            message: "Analysis queued successfully",
            analysis
        });

    } catch (error) {
        console.error("Analysis creation error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create analysis"
        });
    }
};

const getAnalysis = async (req, res) => {
    try {
        const { analysisId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(analysisId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid analysis ID"
            });
        }

        const analysis = await Analysis.findById(analysisId)
            .populate("documentId");

        if (!analysis) {
            return res.status(404).json({
                success: false,
                message: "Analysis not found"
            });
        }

        res.status(200).json({
            success: true,
            analysis
        });

    } catch (error) {
        console.error("Get analysis error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch analysis"
        });
    }
};

const processAnalysis = async (req, res) => {
    try {
        const { analysisId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(analysisId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid analysis ID"
            });
        }

        const analysis = await Analysis.findById(analysisId)
            .populate("documentId");

        if (!analysis) {
            return res.status(404).json({
                success: false,
                message: "Analysis not found"
            });
        }

        // Prevent processing the same analysis twice
        if (analysis.status === "processing") {
            return res.status(409).json({
                success: false,
                message: "Analysis is already processing"
            });
        }

        const extraction = await extractDocumentInformation(
            document.filePath
        );

        analysis.extraction = extraction;

        if (analysis.status === "completed") {
            return res.status(409).json({
                success: false,
                message: "Analysis is already completed",
                analysis
            });
        }

        // --------------------------------
        // STEP 1 — Mark as processing
        // --------------------------------

        analysis.status = "processing";
        await analysis.save();

        // --------------------------------
        // STEP 2 — MOCK FORENSIC RESULTS
        // --------------------------------


        analysis.forensics.ela = {
            suspicious: true,
            score: 0.72,
            regions: [
                {
                    x: 420,
                    y: 310,
                    width: 180,
                    height: 50
                }
            ]
        };

        analysis.forensics.copyMove = {
            suspicious: false,
            score: 0.08,
            regions: []
        };

        analysis.forensics.noiseAnalysis = {
            suspicious: true,
            score: 0.61,
            regions: [
                {
                    x: 420,
                    y: 310,
                    width: 180,
                    height: 50
                }
            ]
        };

        analysis.forensics.metadata = {
            suspicious: false,
            software: "Scanner",
            createdAt: "2026-08-20",
            modifiedAt: "2026-08-20"
        };

        analysis.forensics.tamperLocalization = {
            detected: true,
            score: 0.76,
            heatmapPath: null,
            regions: [
                {
                    x: 420,
                    y: 310,
                    width: 180,
                    height: 50
                }
            ]
        };

        // --------------------------------
        // STEP 3 — MOCK VERIFICATION
        // --------------------------------

        analysis.verification.template = {
            matched: true,
            score: 0.93,
            mismatches: []
        };

        analysis.verification.qr = {
            detected: true,
            valid: false,
            data: {
                certificateNumber: "CERT-2026-001",
                name: "Jane Doe"
            },
            mismatches: [
                "QR name does not match printed certificate name"
            ]
        };

        analysis.verification.consistency = {
            passed: false,
            mismatches: [
                "QR name differs from OCR extracted name"
            ]
        };

        analysis.verification.issuer = {
            verified: false,
            source: "Mock issuer service",
            message: "Issuer verification unavailable"
        };

        // --------------------------------
        // STEP 4 — EVIDENCE
        // --------------------------------

        analysis.evidence = [
            {
                type: "warning",
                source: "ELA",
                message: "Possible image modification detected near certificate information",
                confidence: 0.72
            },
            {
                type: "positive",
                source: "Copy-Move",
                message: "No significant duplicated regions detected",
                confidence: 0.92
            },
            {
                type: "warning",
                source: "Noise Analysis",
                message: "Noise inconsistency detected in a localized region",
                confidence: 0.61
            },
            {
                type: "positive",
                source: "Template",
                message: "Document structure matches the expected certificate template",
                confidence: 0.93
            },
            {
                type: "critical",
                source: "QR",
                message: "QR data does not match the printed certificate name",
                confidence: 0.96
            },
            {
                type: "warning",
                source: "Issuer",
                message: "Official issuer verification was unavailable",
                confidence: 0.50
            }
        ];

        // --------------------------------
        // STEP 5 — RISK SCORE
        // --------------------------------

        analysis.riskScore = 68;

        analysis.finalStatus = "needs_review";

        // --------------------------------
        // STEP 6 — COMPLETE
        // --------------------------------

        analysis.status = "completed";

        await analysis.save();

        res.status(200).json({
            success: true,
            message: "Analysis completed successfully",
            analysis
        });

    } catch (error) {
        console.error("Analysis processing error:", error);

        res.status(500).json({
            success: false,
            message: "Analysis processing failed"
        });
    }
};


module.exports = {
    createAnalysis,
    getAnalysis,
    processAnalysis
};