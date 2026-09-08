const Tesseract = require("tesseract.js");
const mammoth = require("mammoth");
const pdf = require("pdf-poppler");
const path = require("path");
const fs = require("fs");

// -----------------------------------------
// IMAGE OCR
// -----------------------------------------

const extractImageText = async (filePath) => {

    console.log("OCR started:", filePath);

    const result = await Tesseract.recognize(
        filePath,
        "eng",
        {
            logger: (info) => {

                if (info.status === "recognizing text") {
                    console.log(
                        `OCR progress: ${Math.round(info.progress * 100)}%`
                    );
                }

            }
        }
    );

    console.log("OCR completed");

    return {
        text: result.data.text.trim(),
        confidence: result.data.confidence / 100
    };
};


// -----------------------------------------
// PDF OCR
// -----------------------------------------

const extractPdfText = async (filePath) => {

    console.log("PDF processing started:", filePath);

    const outputDir = path.join(
        path.dirname(filePath),
        "pdf-pages"
    );

    // Create directory if it doesn't exist
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    const pdfName = path.basename(
        filePath,
        path.extname(filePath)
    );

    const options = {
        format: "jpeg",
        out_dir: outputDir,
        out_prefix: pdfName,
        page: null
    };

    await pdf.convert(filePath, options);

    const files = fs.readdirSync(outputDir)
        .filter(file =>
            file.startsWith(pdfName) &&
            file.endsWith(".jpg")
        )
        .sort();

    if (files.length === 0) {
        throw new Error(
            "PDF conversion produced no images"
        );
    }

    let combinedText = "";
    let totalConfidence = 0;

    for (const file of files) {

        const imagePath = path.join(
            outputDir,
            file
        );

        console.log(
            "Running OCR on:",
            imagePath
        );

        const result = await extractImageText(
            imagePath
        );

        combinedText += result.text + "\n";

        totalConfidence += result.confidence;
    }

    return {
        text: combinedText.trim(),
        confidence: totalConfidence / files.length
    };
};


// -----------------------------------------
// DOCX EXTRACTION
// -----------------------------------------

const extractDocxText = async (filePath) => {

    console.log(
        "DOCX extraction started:",
        filePath
    );

    const result = await mammoth.extractRawText({
        path: filePath
    });

    console.log("DOCX extraction completed");

    return {
        text: result.value.trim(),
        confidence: 0.95
    };
};


// -----------------------------------------
// MAIN ROUTER
// -----------------------------------------

const extractText = async (
    filePath,
    documentType
) => {

    if (documentType === "image") {
        return extractImageText(filePath);
    }

    if (documentType === "pdf") {
        return extractPdfText(filePath);
    }

    if (documentType === "docx") {
        return extractDocxText(filePath);
    }

    throw new Error(
        `Unsupported document type: ${documentType}`
    );
};


module.exports = {
    extractText
};