const { extractText } = require("./ocrService");
const { extractFields } = require("./fieldExtractor");

const extractDocumentInformation = async (
    filePath,
    documentType
) => {

    const extractionResult = await extractText(
        filePath,
        documentType
    );

    const fields = extractFields(
        extractionResult.text
    );

    return {
        text: extractionResult.text,
        confidence: extractionResult.confidence,
        fields
    };
};

module.exports = {
    extractDocumentInformation
};