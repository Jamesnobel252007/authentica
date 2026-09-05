const { extractFields } = require("./services/extraction/fieldExtractor");

const text = `
Certificate of Completion

Name: John Doe
Certificate No: CERT-2026-001
Course: Computer Science
Institution: Example University
Issue Date: 2026-08-20
`;

const fields = extractFields(text);

console.log(fields);