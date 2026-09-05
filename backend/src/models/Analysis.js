const mongoose = require("mongoose");

const analysisSchema = new mongoose.Schema(
    {
        documentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Document",
            required: true,
            unique: true
        },

        status: {
            type: String,
            enum: ["queued", "processing", "completed", "failed"],
            default: "queued"
        },

        // OCR + extracted document information
        extraction: {
            text: {
                type: String,
                default: ""
            },

            fields: {
                name: String,
                certificateNumber: String,
                course: String,
                institution: String,
                issueDate: String,
                expiryDate: String
            },

            confidence: {
                type: Number,
                default: 0
            }
        },

        // Image/file forensic results
        forensics: {
            ela: {
                suspicious: {
                    type: Boolean,
                    default: false
                },
                score: {
                    type: Number,
                    default: 0
                },
                regions: []
            },

            copyMove: {
                suspicious: {
                    type: Boolean,
                    default: false
                },
                score: {
                    type: Number,
                    default: 0
                },
                regions: []
            },

            noiseAnalysis: {
                suspicious: {
                    type: Boolean,
                    default: false
                },
                score: {
                    type: Number,
                    default: 0
                },
                regions: []
            },

            metadata: {
                suspicious: {
                    type: Boolean,
                    default: false
                },
                software: String,
                createdAt: String,
                modifiedAt: String
            },

            tamperLocalization: {
                detected: {
                    type: Boolean,
                    default: false
                },
                score: {
                    type: Number,
                    default: 0
                },
                heatmapPath: String,
                regions: []
            }
        },

        // Certificate/content verification
        verification: {
            template: {
                matched: {
                    type: Boolean,
                    default: false
                },
                score: {
                    type: Number,
                    default: 0
                },
                mismatches: []
            },

            qr: {
                detected: {
                    type: Boolean,
                    default: false
                },
                valid: {
                    type: Boolean,
                    default: false
                },
                data: mongoose.Schema.Types.Mixed,
                mismatches: []
            },

            consistency: {
                passed: {
                    type: Boolean,
                    default: false
                },
                mismatches: []
            },

            issuer: {
                verified: {
                    type: Boolean,
                    default: false
                },
                source: String,
                message: String
            }
        },

        // Final decision
        riskScore: {
            type: Number,
            default: 0
        },

        finalStatus: {
            type: String,
            enum: ["unknown", "verified", "needs_review", "high_risk"],
            default: "unknown"
        },

        // Human-readable evidence
        evidence: [
            {
                type: {
                    type: String,
                    enum: [
                        "positive",
                        "warning",
                        "critical",
                        "info"
                    ]
                },

                source: String,
                message: String,
                confidence: Number
            }
        ],

        error: {
            type: String,
            default: null
        }
    },

    {
        timestamps: true
    }
);

module.exports = mongoose.model("Analysis", analysisSchema);