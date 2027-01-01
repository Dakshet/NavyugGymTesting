const { accessGoogleSheet, fetchData, fetchAdminData } = require("./user");
const { PAYMENTS_SHEET, PAYMENT_COL, PAYMENT_TYPE, PAYMENT_STATUS, fetchPayments, findPaymentIndex, isCancelled } = require("../services/paymentRecords");
const { parseReportRange, buildCollectionReport } = require("../services/collectionReport");
const { ADMIN_COL, canViewCollection } = require("../services/reportAccess");
const { getIstDateParts, formatSheetDate, parseSheetDate, todayIst, addDays } = require("../services/sheetDates");
const { COL } = require("../services/userColumns");

const spreadsheetId = process.env.SPREADSHEETID;
// A mistake is noticed soon. Older payments cannot be cancelled by a slip of the finger.
const CANCEL_WITHIN_DAYS = 30;

async function findAdmin(mobile) {
    const adminData = await fetchAdminData();
    if (!adminData) throw new Error("AdminData could not be read");
    return adminData.find((row) => row[ADMIN_COL.MOBILE] === mobile);
}

// Middleware, after fetchUser. 403 and not 400, because the frontend treats 400 as an expired login.
async function requireCollectionAccess(req, res, next) {
    try {
        const admin = await findAdmin(req.user.id);
        if (!canViewCollection(admin)) {
            return res.status(403).json({ success: false, Error: "You do not have access to the collection report." })
        }
        req.adminName = admin[ADMIN_COL.NAME];
        return next();
    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}

// Tells the menu which links to show
async function fetchAdminAccess(req, res) {
    try {
        const admin = await findAdmin(req.user.id);
        return res.status(200).json({ success: true, Data: { canViewCollection: canViewCollection(admin) } })
    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}

// Why this member's approval cannot be cancelled, or null when it can
function findCancelProblem(memberRow, payment) {
    if (!memberRow || memberRow[COL.PAID] !== "Yes" || !payment || isCancelled(payment)) {
        return "This payment is already cancelled or the member was removed.";
    }
    if (payment[PAYMENT_COL.TYPE] === PAYMENT_TYPE.RENEWAL) {
        return "A renewal cannot be cancelled here.";
    }
    const paidOn = parseSheetDate(payment[PAYMENT_COL.DATE]);
    if (!paidOn || addDays(paidOn, CANCEL_WITHIN_DAYS) < todayIst()) {
        return `Only payments from the last ${CANCEL_WITHIN_DAYS} days can be cancelled.`;
    }
    return null;
}

async function readMembersAndPayments() {
    const sheets = await accessGoogleSheet();
    const [members, payments] = await Promise.all([fetchData(), fetchPayments(sheets, spreadsheetId)]);
    if (!members) throw new Error("UserData could not be read");
    return { sheets, members, payments };
}

// Read-only: ?from=YYYY-MM-DD&to=YYYY-MM-DD, both days included
async function fetchCollectionReport(req, res) {
    try {
        const range = parseReportRange(req.query);
        if (range.error) {
            return res.status(422).json({ success: false, Error: range.error })
        }

        const { members, payments } = await readMembersAndPayments();
        const membersById = new Map(members.filter((row) => row.length > 0).map((row) => [row[COL.FILE_ID], row]));
        const canCancel = ({ memberId, date }) => {
            const member = membersById.get(memberId);
            const payment = member && payments[findPaymentIndex(payments, member)];
            return findCancelProblem(member, payment) === null
                && parseSheetDate(payment[PAYMENT_COL.DATE]).getTime() === date.getTime();
        };

        return res.status(200).json({ success: true, Data: buildCollectionReport(payments, range, canCancel) })

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "The payment records could not be read. Please try again." })
    }
}

// "Approved by mistake": the member goes back to the waiting list and the payment stops counting.
// The record stays in the tab, marked with who cancelled it.
async function cancelApproval(req, res) {
    try {
        const { sheets, members, payments } = await readMembersAndPayments();
        const memberIndex = members.findIndex((row) => row.length > 0 && row[COL.FILE_ID] === req.params.id);
        const member = members[memberIndex];
        const paymentIndex = member ? findPaymentIndex(payments, member) : -1;

        const problem = findCancelProblem(member, payments[paymentIndex]);
        if (problem) {
            return res.status(409).json({ success: false, Error: problem })
        }

        const memberRow = memberIndex + 2;
        const paymentRow = paymentIndex + 2;
        // One request, so the member and the payment can never disagree. The fee in M stays, as after a signup.
        await sheets.spreadsheets.values.batchUpdate({
            spreadsheetId,
            resource: {
                valueInputOption: "USER_ENTERED",
                data: [
                    { range: `${PAYMENTS_SHEET}!H${paymentRow}`, values: [[PAYMENT_STATUS.CANCELLED, req.adminName, formatSheetDate(getIstDateParts())]] },
                    { range: `UserData!L${memberRow}`, values: [["No"]] },
                    { range: `UserData!N${memberRow}`, values: [[""]] },
                    { range: `UserData!R${memberRow}`, values: [["", ""]] },
                ],
            },
        });

        return res.status(200).json({ success: true, Data: "Approval cancelled." })

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}

module.exports = { requireCollectionAccess, fetchAdminAccess, fetchCollectionReport, cancelApproval };
