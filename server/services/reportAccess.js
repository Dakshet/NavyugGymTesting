// The admins who may see the collection report: REPORT_ADMIN_EMAILS, separated by commas.
// Nobody may see it while the setting is missing.
const ADMIN_COL = { NAME: 0, EMAIL: 1, MOBILE: 2 };

function canViewCollection(adminRow) {
    const email = String(adminRow?.[ADMIN_COL.EMAIL] ?? "").trim().toLowerCase();
    const allowed = (process.env.REPORT_ADMIN_EMAILS ?? "").split(",").map((entry) => entry.trim().toLowerCase());
    return email !== "" && allowed.includes(email);
}

module.exports = { ADMIN_COL, canViewCollection };
