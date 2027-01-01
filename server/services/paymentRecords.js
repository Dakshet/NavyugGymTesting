// The "Payments" sheet tab: one row for every fee received. A renewal overwrites the member's row in
// UserData and the daily cleanup clears it, so this tab is the only lasting record of past payments.
const { COL, PAYMENT_METHOD } = require("./userColumns");
const { parseSheetDate, toSheetDate } = require("./sheetDates");

const PAYMENTS_SHEET = "Payments";
// Column positions (0-based). Keep in step with the header row of the tab.
const PAYMENT_COL = {
    DATE: 0, NAME: 1, TYPE: 2, AMOUNT: 3, METHOD: 4, APPROVED_BY: 5, MEMBER_ID: 6,
    STATUS: 7, CANCELLED_BY: 8, CANCELLED_ON: 9,
};
const PAYMENT_TYPE = { NEW: "New", RENEWAL: "Renewal" };
const PAYMENT_STATUS = { PAID: "Paid", CANCELLED: "Cancelled" };

function buildPaymentRow({ date, name, type, amount, method, approvedBy, memberId }) {
    return [date, name, type, Number(amount), method ?? "", approvedBy ?? "", memberId, PAYMENT_STATUS.PAID, "", ""];
}

// Someone may type the status by hand, so the case does not matter and an empty cell counts as paid
function isCancelled(payment) {
    return String(payment[PAYMENT_COL.STATUS] ?? "").trim().toLowerCase() === PAYMENT_STATUS.CANCELLED.toLowerCase();
}

function isSameDay(first, second) {
    const firstDate = parseSheetDate(first);
    return firstDate !== null && firstDate.getTime() === parseSheetDate(second)?.getTime();
}

// Index of the record that belongs to the member's current approval, or -1.
// Rows approved before payment dates were stored have only one payment, so the member ID is enough for them.
function findPaymentIndex(payments, memberRow) {
    const paidOn = memberRow[COL.PAYMENT_DATE];
    const matches = (payment) => payment[PAYMENT_COL.MEMBER_ID] === memberRow[COL.FILE_ID]
        && (!paidOn || isSameDay(payment[PAYMENT_COL.DATE], paidOn));

    const activeIndex = payments.findIndex((payment) => matches(payment) && !isCancelled(payment));
    return activeIndex !== -1 ? activeIndex : payments.findIndex(matches);
}

// Records for approved members whose payment is not in the tab yet. A cancelled record counts as present,
// so a payment that somebody cancelled by hand never comes back.
function findMissingPayments(memberRows, payments) {
    return memberRows
        .filter((row) => row.length > 0 && row[COL.PAID] === "Yes" && Number(row[COL.AMOUNT]) > 0)
        .filter((row) => findPaymentIndex(payments, row) === -1)
        .flatMap((row) => {
            const date = parseSheetDate(row[COL.PAYMENT_DATE]) ?? parseSheetDate(row[COL.START_DATE]);
            if (!date) return [];
            const hasPaidBefore = payments.some((payment) => payment[PAYMENT_COL.MEMBER_ID] === row[COL.FILE_ID]);
            return [buildPaymentRow({
                date: toSheetDate(date),
                name: row[COL.NAME],
                type: hasPaidBefore ? PAYMENT_TYPE.RENEWAL : PAYMENT_TYPE.NEW,
                amount: row[COL.AMOUNT],
                // The gym took only cash before the method was stored
                method: row[COL.PAYMENT_METHOD] || PAYMENT_METHOD.CASH,
                approvedBy: row[COL.ACCEPTED_BY],
                memberId: row[COL.FILE_ID],
            })];
        });
}

// Throws when the tab cannot be read, so callers never mistake a failed read for "no payments"
async function fetchPayments(sheets, spreadsheetId) {
    const response = await sheets.spreadsheets.values.get({ spreadsheetId, range: PAYMENTS_SHEET });
    return (response.data.values ?? []).slice(1);
}

// RAW keeps the dates as typed text and stops a name such as "=..." from running as a formula
async function appendPayments(sheets, spreadsheetId, rows) {
    if (rows.length === 0) return;
    await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: PAYMENTS_SHEET,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        resource: { values: rows },
    });
}

module.exports = {
    PAYMENTS_SHEET, PAYMENT_COL, PAYMENT_TYPE, PAYMENT_STATUS,
    buildPaymentRow, isCancelled, findPaymentIndex, findMissingPayments, fetchPayments, appendPayments,
};
