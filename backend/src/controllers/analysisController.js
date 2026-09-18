
const mongoose = require("mongoose");

const Document = require("../models/Document");
const Analysis = require("../models/Analysis");


const {
    analyzeDocumentWithAI
} = require("../services/ai/aiEngineService");

const {
    mapAIResultToAnalysis
} = require("../services/ai/aiResultMapper");


// ==========================================
// CREATE ANALYSIS
// ==========================================

const createAnalysis = async (req, res) => {

    try {

        const { documentId } = req.params;

        // Validate ID
        if (!mongoose.Types.ObjectId.isValid(documentId)) {

            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });

        }

        // Find document
        const document = await Document.findById(documentId);

        if (!document) {

            return res.status(404).json({
                success: false,
                message: "Document not found"
            });

        }

        // Check existing analysis
        const existingAnalysis =
            await Analysis.findOne({ documentId });

        if (existingAnalysis) {

            return res.status(409).json({
                success: false,
                message: "Analysis already exists",
                analysis: existingAnalysis
            });

        }

        // Create analysis
        const analysis = await Analysis.create({
            documentId: document._id,
            status: "queued"
        });

        return res.status(201).json({
            success: true,
            message: "Analysis created successfully",
            analysis
        });

    } catch (error) {

        console.error(
            "Create analysis error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to create analysis",
            error: error.message
        });
    }
};


// ==========================================
// GET ANALYSIS
// ==========================================

const getAnalysis = async (req, res) => {

    try {

        const { analysisId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(analysisId)) {

            return res.status(400).json({
                success: false,
                message: "Invalid analysis ID"
            });

        }

        const analysis =
            await Analysis.findById(analysisId)
                .populate("documentId");

        if (!analysis) {

            return res.status(404).json({
                success: false,
                message: "Analysis not found"
            });

        }

        return res.status(200).json({
            success: true,
            analysis
        });

    } catch (error) {

        console.error(
            "Get analysis error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to fetch analysis",
            error: error.message
        });
    }
};


// ==========================================
// PROCESS ANALYSIS
// ==========================================

const processAnalysis = async (req, res) => {
    try {
        const { analysisId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(analysisId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid analysis ID"
            });
        }

        const analysis = await Analysis.findById(analysisId);

        if (!analysis) {
            return res.status(404).json({
                success: false,
                message: "Analysis not found"
            });
        }

        // Prevent duplicate processing
        if (analysis.status === "processing") {
            return res.status(409).json({
                success: false,
                message: "Analysis is already processing"
            });
        }

        if (analysis.status === "completed") {
            return res.status(409).json({
                success: false,
                message: "Analysis is already completed",
                analysis
            });
        }

        const document = await Document.findById(
            analysis.documentId
        );

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        // -----------------------------------------
        // 1. Mark processing
        // -----------------------------------------

        analysis.status = "processing";
        analysis.error = null;

        await analysis.save();

        document.status = "processing";

        await document.save();

        console.log(
            `Starting AI analysis for ${analysisId}`
        );

        // -----------------------------------------
        // 2. Send document to Python AI engine
        // -----------------------------------------

        const aiResult =
            await analyzeDocumentWithAI(
                document.filePath
            );

        console.log(
            "AI analysis completed successfully"
        );

        // -----------------------------------------
        // 3. Convert AI result to MongoDB structure
        // -----------------------------------------

        const mappedResult =
            mapAIResultToAnalysis(aiResult);

        console.log(
            "AI result mapped successfully"
        );

        // -----------------------------------------
        // 4. Save AI result to Analysis
        // -----------------------------------------

        analysis.extraction =
            mappedResult.extraction;

        analysis.forensics =
            mappedResult.forensics;

        analysis.verification =
            mappedResult.verification;

        analysis.riskScore =
            mappedResult.riskScore;

        analysis.finalStatus =
            mappedResult.finalStatus;

        analysis.evidence =
            mappedResult.evidence;

        analysis.status = "completed";
        analysis.error = null;

        await analysis.save();

        // -----------------------------------------
        // 5. Mark document completed
        // -----------------------------------------

        document.status = "completed";

        await document.save();

        console.log(
            `Analysis ${analysisId} completed`
        );

        return res.status(200).json({
            success: true,
            message: "Analysis completed successfully",
            analysis
        });

    } catch (error) {
        console.error(
            "Analysis processing error:",
            error
        );

        try {
            const { analysisId } = req.params;

            const failedAnalysis =
                await Analysis.findById(
                    analysisId
                );

            if (failedAnalysis) {
                failedAnalysis.status = "failed";
                failedAnalysis.error =
                    error.message;

                await failedAnalysis.save();

                await Document.findByIdAndUpdate(
                    failedAnalysis.documentId,
                    {
                        status: "failed"
                    }
                );
            }
        } catch (updateError) {
            console.error(
                "Failed to update failed analysis:",
                updateError
            );
        }

        return res.status(500).json({
            success: false,
            error: {
                code: "ANALYSIS_PROCESSING_FAILED",
                message: "Document analysis failed"
            }
        });
    }
};


module.exports = {
    createAnalysis,
    getAnalysis,
    processAnalysis
};

