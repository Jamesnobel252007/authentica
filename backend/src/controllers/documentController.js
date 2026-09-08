const Document = require("../models/Document");

const uploadDocument = async (req, res) => {
    try {

        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: {
                    code: "NO_FILE",
                    message: "No document uploaded"
                }
            });
        }

        const document = await Document.create({
            originalName: req.file.originalname,
            fileName: req.file.filename,
            filePath: req.file.path,
            mimeType: req.file.mimetype,
            fileSize: req.file.size
        });

        return res.status(201).json({
            success: true,
            message: "Document uploaded successfully",
            document
        });

    } catch (error) {

        console.error("Document upload error:", error);

        return res.status(500).json({
            success: false,
            error: {
                code: "DOCUMENT_CREATE_FAILED",
                message: "Failed to save document information"
            }
        });
    }
};

module.exports = {
    uploadDocument
};