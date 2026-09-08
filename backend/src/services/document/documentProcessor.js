const path = require("path");

const processDocument = async (document) => {
    const extension = path
        .extname(document.fileName)
        .toLowerCase();

    let documentType = "unknown";

    if ([".jpg", ".jpeg", ".png", ".webp"].includes(extension)) {
        documentType = "image";
    } else if (extension === ".pdf") {
        documentType = "pdf";
    } else if (extension === ".docx") {
        documentType = "docx";
    }

    return {
        documentId: document._id,
        fileName: document.fileName,
        filePath: document.filePath,
        documentType,
        extension,
        status: "ready_for_extraction"
    };
};

module.exports = {
    processDocument
};