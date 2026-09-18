const {
    analyzeDocumentWithAI
} = require("./services/ai/aiEngineService");

const filePath = process.argv[2];

if (!filePath) {
    console.error(
        "Usage: node test-ai.js <path-to-document>"
    );
    process.exit(1);
}

(async () => {
    try {
        const result = await analyzeDocumentWithAI(filePath);

        console.log("\n==============================");
        console.log("AI ENGINE CONNECTION SUCCESS");
        console.log("==============================\n");

        console.log(
            JSON.stringify(result, null, 2)
        );

    } catch (error) {
        console.error("\n==============================");
        console.error("AI ENGINE CONNECTION FAILED");
        console.error("==============================\n");

        console.error(error.message);

        process.exit(1);
    }
})();