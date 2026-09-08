const multer = require("multer");
const path = require("path");
const fs = require("fs");

const uploadDir = path.join(__dirname, "../uploads");

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },

    filename: (req, file, cb) => {
        const uniqueName =
            `${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(file.originalname)}`;

        cb(null, uniqueName);
    }
});

const allowedExtensions = [
    ".pdf",
    ".doc",
    ".docx",
    ".jpg",
    ".jpeg",
    ".png",
    ".webp"
];

const allowedMimeTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/octet-stream"
];

const fileFilter = (req, file, cb) => {

    console.log("UPLOAD FILE:");
    console.log("Original name:", file.originalname);
    console.log("MIME type:", file.mimetype);

    const extension = path
        .extname(file.originalname)
        .toLowerCase();

    const extensionAllowed =
        allowedExtensions.includes(extension);

    const mimeAllowed =
        allowedMimeTypes.includes(file.mimetype);

    if (extensionAllowed && mimeAllowed) {
        return cb(null, true);
    }

    console.log("Rejected file:");
    console.log("Extension:", extension);
    console.log("MIME:", file.mimetype);

    const error = new Error(
        `Unsupported file type: ${extension}`
    );

    error.code = "UNSUPPORTED_FILE_TYPE";

    return cb(error);
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024
    }
});

module.exports = upload;