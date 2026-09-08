const path = require("path");

const { extractText } = require("./services/extraction/ocrService");

const pdfPath = path.join(
    __dirname,
    "uploads",
    "1788597638485-576568110.pdf"
);

const run = async () => {
    try {

        const result = await extractText(
            pdfPath,
            "pdf"
        );

        console.log("\n========== OCR RESULT ==========\n");

        console.log("TEXT:");
        console.log(result.text);

        console.log("\nCONFIDENCE:");
        console.log(result.confidence);

        console.log("\n================================\n");

    } catch (error) {

        console.error("OCR TEST FAILED:");
        console.error(error);

    }
};

run();