const Tesseract = require("tesseract.js");

const extractText = async (imagePath) => {
    try {
        console.log("OCR started:", imagePath);

        const result = await Tesseract.recognize(
            imagePath,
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

        const text = result.data.text.trim();

        console.log("OCR completed");

        return {
            text,
            confidence: result.data.confidence / 100
        };

    } catch (error) {
        console.error("OCR error:", error);
        throw error;
    }
};

module.exports = {
    extractText
};