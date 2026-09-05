const path = require("path");

const { extractText } = require("./services/extraction/ocrService");

const imagePath = path.join(
    __dirname,
    "../uploads/verf.jpg"
);

const run = async () => {
    try {
        const result = await extractText(imagePath);

        console.log("\n========== OCR RESULT ==========\n");
        console.log(result);
        console.log("\n================================\n");

    } catch (error) {
        console.error(error);
    }
};

run();