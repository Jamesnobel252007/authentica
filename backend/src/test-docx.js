const path = require("path");

const { extractText } = require("./services/extraction/ocrService");

const docxPath = path.join(
    __dirname,
    "uploads",
    "1788544042249-442938014.docx"
);

const run = async () => {
    try {

        const result = await extractText(
            docxPath,
            "docx"
        );

        console.log("\n========== DOCX RESULT ==========\n");

        console.log("TEXT:");
        console.log(result.text);

        console.log("\nCONFIDENCE:");
        console.log(result.confidence);

        console.log("\n=================================\n");

    } catch (error) {

        console.error("DOCX TEST FAILED:");
        console.error(error);

    }
};

run();