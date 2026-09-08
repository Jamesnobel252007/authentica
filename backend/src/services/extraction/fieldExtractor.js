const extractFields = (text) => {

    const fields = {
        name: null,
        certificateNumber: null,
        course: null,
        institution: null,
        issueDate: null,
        expiryDate: null
    };

    const lines = text
        .split("\n")
        .map(line => line.trim())
        .filter(Boolean);

    for (const line of lines) {

        if (/name\s*:/i.test(line)) {
            fields.name = line
                .replace(/name\s*:/i, "")
                .trim();
        }

        if (/certificate\s*(no|number)\s*:/i.test(line)) {
            fields.certificateNumber = line
                .replace(
                    /certificate\s*(no|number)\s*:/i,
                    ""
                )
                .trim();
        }

        if (/course\s*:/i.test(line)) {
            fields.course = line
                .replace(/course\s*:/i, "")
                .trim();
        }

        if (/institution\s*:/i.test(line)) {
            fields.institution = line
                .replace(/institution\s*:/i, "")
                .trim();
        }

        if (/issue\s*date\s*:/i.test(line)) {
            fields.issueDate = line
                .replace(/issue\s*date\s*:/i, "")
                .trim();
        }

        if (/expiry\s*date\s*:/i.test(line)) {
            fields.expiryDate = line
                .replace(/expiry\s*date\s*:/i, "")
                .trim();
        }
    }

    return fields;
};

module.exports = {
    extractFields
};