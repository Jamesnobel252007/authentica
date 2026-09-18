const fs = require("fs");

const {
    mapAIResultToAnalysis
} = require("./services/ai/aiResultMapper");

const aiResult = JSON.parse(
    fs.readFileSync(
        "../AI-engine/result.json",
        "utf8"
    )
);

try {
    const mapped =
        mapAIResultToAnalysis(aiResult);

    console.log(
        JSON.stringify(
            mapped,
            null,
            2
        )
    );

    console.log(
        "\nMAPPER TEST SUCCESS"
    );
} catch (error) {
    console.error(
        "\nMAPPER TEST FAILED"
    );

    console.error(error);
}