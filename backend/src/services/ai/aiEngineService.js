const fs = require("fs/promises");
const path = require("path");

const AI_ENGINE_URL =
    process.env.AI_ENGINE_URL || "http://127.0.0.1:8000";

const analyzeDocumentWithAI = async (filePath) => {
    try {
        const absolutePath = path.resolve(filePath);

        // Read the uploaded document
        const fileBuffer = await fs.readFile(absolutePath);

        // Create multipart/form-data
        const formData = new FormData();

        const blob = new Blob([fileBuffer]);

        formData.append(
            "file",
            blob,
            path.basename(absolutePath)
        );

        console.log("Sending document to AI engine...");
        console.log("AI Engine:", `${AI_ENGINE_URL}/analyze`);
        console.log("File:", absolutePath);

        // Send document to FastAPI
        const response = await fetch(
            `${AI_ENGINE_URL}/analyze`,
            {
                method: "POST",
                body: formData
            }
        );

        let data;

        try {
            data = await response.json();
        } catch (error) {
            throw new Error(
                `AI engine returned an invalid response. HTTP ${response.status}`
            );
        }

        // Handle HTTP errors
        if (!response.ok) {
            throw new Error(
                data.detail ||
                data.message ||
                `AI engine request failed with HTTP ${response.status}`
            );
        }

        // Handle application-level errors
        if (!data.success) {
            throw new Error(
                data.detail ||
                data.message ||
                "AI engine analysis failed"
            );
        }

        console.log("AI analysis received successfully");

        // Return only the actual AI result
        return data.result;

    } catch (error) {
        console.error("AI Engine Service Error:", error.message);
        throw error;
    }
};

module.exports = {
    analyzeDocumentWithAI
};