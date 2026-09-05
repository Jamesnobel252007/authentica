const { extractText } = require("./ocrService");
const { extractFields } = require("./fieldExtractor");

const extractDocumentInformation = async (imagePath) => {

    const ocrResult = await extractText(imagePath);

    const fields = extractFields(ocrResult.text);

    return {
        text: ocrResult.text,
        confidence: ocrResult.confidence,
        fields
    };
};

module.exports = {
    extractDocumentInformation
};