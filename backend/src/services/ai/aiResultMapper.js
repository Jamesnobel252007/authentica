const clamp = (value, min, max) => {
    const number = Number(value);

    if (Number.isNaN(number)) {
        return min;
    }

    return Math.min(Math.max(number, min), max);
};

const mapFinalStatus = (riskAssessment = {}) => {
    const level = String(
        riskAssessment.level || ""
    ).toUpperCase();

    const verificationStatus = String(
        riskAssessment.verification_status || ""
    ).toUpperCase();

    // Never call limited/unverified evidence "verified"
    if (
        level.includes("HIGH RISK") ||
        level.includes("CRITICAL") ||
        verificationStatus.includes("HIGH_RISK")
    ) {
        return "high_risk";
    }

    if (
        verificationStatus === "VERIFIED" ||
        verificationStatus === "AUTHENTIC"
    ) {
        return "verified";
    }

    return "needs_review";
};

const mapEvidence = (aiResult = {}) => {
    const evidence = [];

    const addEvidence = (
        item,
        defaultSource = "ai_engine"
    ) => {
        if (!item) return;

        evidence.push({
            type:
                item.severity === "critical"
                    ? "critical"
                    : item.severity === "warning"
                        ? "warning"
                        : item.severity === "positive"
                            ? "positive"
                            : "info",

            source:
                item.code ||
                defaultSource,

            message:
                item.message ||
                String(item),

            confidence: clamp(
                item.confidence ?? 0,
                0,
                1
            )
        });
    };

    // Evidence returned directly by AI
    for (const item of aiResult.evidence || []) {
        addEvidence(item);
    }

    // Passed checks
    for (const message of aiResult.passed_checks || []) {
        evidence.push({
            type: "positive",
            source: "passed_check",
            message,
            confidence: 1
        });
    }

    // Failed checks
    for (const message of aiResult.failed_checks || []) {
        evidence.push({
            type: "critical",
            source: "failed_check",
            message,
            confidence: 1
        });
    }

    // Warnings
    for (const message of aiResult.warnings || []) {
        evidence.push({
            type: "warning",
            source: "warning",
            message,
            confidence: 1
        });
    }

    // Key findings
    for (const finding of aiResult.key_findings || []) {
        if (typeof finding === "string") {
            evidence.push({
                type: "warning",
                source: "key_finding",
                message: finding,
                confidence: 1
            });
        } else {
            addEvidence(
                finding,
                "key_finding"
            );
        }
    }

    // Evidence from individual signals
    const signals = aiResult.signals || {};

    for (const signal of signals.forensics || []) {
        for (const item of signal.evidence || []) {
            addEvidence(
                item,
                "forensics"
            );
        }
    }

    for (const item of signals.tamper?.evidence || []) {
        addEvidence(
            item,
            "tamper"
        );
    }

    for (const item of signals.qr?.evidence || []) {
        addEvidence(
            item,
            "qr"
        );
    }

    for (const item of signals.metadata?.evidence || []) {
        addEvidence(
            item,
            "metadata"
        );
    }

    for (const item of signals.consistency?.evidence || []) {
        addEvidence(
            item,
            "consistency"
        );
    }

    for (const item of signals.template?.evidence || []) {
        addEvidence(
            item,
            "template"
        );
    }

    return evidence;
};

const mapExtraction = (aiResult = {}) => {
    const fields = {
        name: undefined,
        certificateNumber: undefined,
        course: undefined,
        institution: undefined,
        issueDate: undefined,
        expiryDate: undefined
    };

    const extractedFields =
        aiResult.extracted_fields || [];

    let totalConfidence = 0;

    for (const field of extractedFields) {
        if (
            field.confidence !== undefined
        ) {
            totalConfidence += Number(
                field.confidence
            );
        }

        const name = String(
            field.field || ""
        ).toLowerCase();

        const value = field.value;

        if (!value) continue;

        if (
            name.includes("recipient_name") ||
            name === "name"
        ) {
            fields.name ??= String(value);
        }

        else if (
            name.includes("certificate_number") ||
            name.includes("document_number")
        ) {
            fields.certificateNumber ??=
                String(value);
        }

        else if (
            name.includes("course") ||
            name.includes("program")
        ) {
            fields.course ??=
                String(value);
        }

        else if (
            name.includes("institution") ||
            name.includes("issuer")
        ) {
            fields.institution ??=
                String(value);
        }

        else if (
            name.includes("issue_date") ||
            name.includes("completion_date")
        ) {
            fields.issueDate ??=
                String(value);
        }

        else if (
            name.includes("expiry_date")
        ) {
            fields.expiryDate ??=
                String(value);
        }
    }

    const confidence =
        extractedFields.length > 0
            ? totalConfidence /
            extractedFields.length
            : 0;

    /*
     * The AI engine stores OCR spatial data under
     * signals.ocr.pages.
     *
     * We preserve the useful OCR text here.
     */
    const ocrPages =
        aiResult.signals?.ocr?.pages || [];

    const text = ocrPages
        .flatMap(page =>
            page.lines || []
        )
        .join("\n");

    return {
        text,
        fields,
        confidence: clamp(
            confidence,
            0,
            1
        )
    };
};

const mapForensics = (aiResult = {}) => {
    const signals =
        aiResult.signals || {};

    const forensicPages =
        signals.forensics || [];

    const firstPage =
        forensicPages[0] || {};

    const tamper =
        signals.tamper || {};

    return {
        ela: {
            suspicious:
                tamper.indicators?.length > 0 ||
                (tamper.tamper_score || 0) > 50,

            score: clamp(
                tamper.tamper_score || 0,
                0,
                100
            ),

            regions:
                tamper.suspicious_regions || []
        },

        copyMove: {
            suspicious: false,
            score: 0,
            regions: []
        },

        noiseAnalysis: {
            suspicious: false,
            score: 0,
            regions: []
        },

        metadata: {
            suspicious:
                (signals.metadata?.evidence || [])
                    .some(
                        item =>
                            item.severity ===
                            "warning" ||
                            item.severity ===
                            "critical"
                    ),

            software:
                signals.metadata?.properties
                    ?.software,

            createdAt:
                signals.metadata?.properties
                    ?.created_at,

            modifiedAt:
                signals.metadata?.properties
                    ?.filesystem_modified_utc
        },

        tamperLocalization: {
            detected:
                (tamper.suspicious_regions || [])
                    .length > 0,

            score: clamp(
                tamper.tamper_score || 0,
                0,
                100
            ),

            heatmapPath:
                undefined,

            regions:
                tamper.suspicious_regions || []
        }
    };
};

const mapVerification = (aiResult = {}) => {
    const signals =
        aiResult.signals || {};

    const template =
        signals.template || {};

    const qr =
        signals.qr || {};

    const consistency =
        signals.consistency || {};

    return {
        template: {
            matched:
                template.status === "AVAILABLE" &&
                template.matched === true,

            score: clamp(
                template.score || 0,
                0,
                100
            ),

            mismatches:
                template.mismatches || []
        },

        qr: {
            detected:
                (qr.items || []).length > 0,

            valid:
                qr.status === "AVAILABLE" &&
                (qr.items || []).length > 0 &&
                (qr.items || []).every(
                    item => item.valid !== false
                ),

            data:
                qr.items || [],

            mismatches:
                qr.mismatches || []
        },

        consistency: {
            passed:
                consistency.status === "AVAILABLE" &&
                (consistency.issues || []).length === 0,

            mismatches:
                consistency.issues || []
        },

        issuer: {
            verified: false,
            source: "not_available",
            message:
                "Issuer verification is not available yet."
        }
    };
};


const mapAIResultToAnalysis = (aiResult) => {
    
    if (
        !aiResult ||
        typeof aiResult !== "object"
    ) {
        throw new Error(
            "Invalid AI engine result"
        );
    }


    const riskAssessment =
        aiResult.risk_assessment || {};

    return {
        extraction:
            mapExtraction(aiResult),

        forensics:
            mapForensics(aiResult),

        verification:
            mapVerification(aiResult),

        riskScore: clamp(
            riskAssessment.score || 0,
            0,
            100
        ),

        finalStatus:
            mapFinalStatus(
                riskAssessment
            ),

        evidence:
            mapEvidence(aiResult)
    };
};

module.exports = {
    mapAIResultToAnalysis
};