const Document = require("../models/Document");

const uploadDocument = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "No document uploaded"
            });
        }

        const document = await Document.create({
            originalName: req.file.originalname,
            fileName: req.file.filename,
            filePath: req.file.path,
            mimeType: req.file.mimetype,
            fileSize: req.file.size
        });

        res.status(201).json({
            success: true,
            message: "Document uploaded successfully",
            document
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Document upload failed"
        });
    }
};

module.exports = {
    uploadDocument
};