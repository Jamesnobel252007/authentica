const {
    extractText
} = require("./services/extraction/ocrService");

const test = async () => {

    try {

        const filePath =
            "uploads/pdf-pages/1788544042249-442938014.docx";

        const result = await extractText(
            filePath,
            "docx"
        );

        console.log("\n========== EXTRACTION RESULT ==========\n");

        console.log(result);

        console.log(
            "\n=======================================\n"
        );

    } catch (error) {

        console.error(
            "Extraction test failed:",
            error
        );

    }
};

test();