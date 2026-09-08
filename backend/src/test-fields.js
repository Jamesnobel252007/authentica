const { extractFields } = require("./services/extraction/fieldExtractor");

const text = `
Name: James Nobel
Certificate No: AUTH-2026-001
Course: Bachelor of Information Technology
Institution: Syed Ammal Engineering College
Issue Date: 08-09-2026
`;

const fields = extractFields(text);

console.log("\n========== FIELD EXTRACTION ==========\n");

console.log(fields);

console.log("\n======================================\n");