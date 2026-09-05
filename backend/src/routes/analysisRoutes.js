const express = require("express");

const router = express.Router();

const {
    createAnalysis,
    getAnalysis,
    processAnalysis
} = require("../controllers/analysisController");

router.post("/:documentId", createAnalysis);

router.get("/:analysisId", getAnalysis);

router.post("/:analysisId/process", processAnalysis);

module.exports = router;