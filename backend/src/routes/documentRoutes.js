const express = require("express");

const router = express.Router();

const upload = require("../middleware/uploadMiddleware");

const {
    uploadDocument
} = require("../controllers/documentController");

router.post(
    "/upload",
    (req, res, next) => {
        upload.single("document")(req, res, (err) => {

            if (err) {

                console.error("Upload middleware error:", err);

                if (err.code === "LIMIT_FILE_SIZE") {
                    return res.status(413).json({
                        success: false,
                        error: {
                            code: "FILE_TOO_LARGE",
                            message: "File size exceeds the 10 MB limit"
                        }
                    });
                }

                if (err.code === "UNSUPPORTED_FILE_TYPE") {
                    return res.status(400).json({
                        success: false,
                        error: {
                            code: "UNSUPPORTED_FILE_TYPE",
                            message: err.message
                        }
                    });
                }

                return res.status(400).json({
                    success: false,
                    error: {
                        code: "UPLOAD_ERROR",
                        message: err.message || "File upload failed"
                    }
                });
            }

            next();
        });
    },
    uploadDocument
);

module.exports = router;