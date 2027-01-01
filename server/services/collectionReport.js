const { PAYMENT_COL, PAYMENT_TYPE, isCancelled } = require("./paymentRecords");
const { parseSheetDate, toSheetDate } = require("./sheetDates");

const MAX_REPORT_YEARS = 10;

// "YYYY-MM-DD" from a date input -> Date at local midnight, or null when it is not a real date
function parseIsoDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ""));
    return match ? parseSheetDate(`${match[3]}-${match[2]}-${match[1]}`) : null;
}

// Returns { from, to } or { error }
function parseReportRange({ from, to }) {
    const fromDate = parseIsoDate(from);
    const toDate = parseIsoDate(to);
    if (!fromDate || !toDate) {
        return { error: "Please choose both dates." };
    }
    if (fromDate > toDate) {
        return { error: "The From date must be before the To date." };
    }
    if (toDate.getFullYear() - fromDate.getFullYear() >= MAX_REPORT_YEARS) {
        return { error: `Please choose a period shorter than ${MAX_REPORT_YEARS} years.` };
    }
    return { from: fromDate, to: toDate };
}

function monthKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

// Every month the period touches, so a month without payments still shows as 0
function listMonths(from, to) {
    const months = [];
    for (let month = new Date(from.getFullYear(), from.getMonth(), 1); month <= to; month = new Date(month.getFullYear(), month.getMonth() + 1, 1)) {
        months.push(monthKey(month));
    }
    return months;
}

function summarise(payments) {
    return {
        entries: payments.length,
        amount: payments.reduce((total, payment) => total + payment.amount, 0),
    };
}

// Readable, uncancelled payments. Two admins approving the same member at the same moment can save
// the payment twice, so one member counts once per day.
function readPayments(rows) {
    const seen = new Set();
    const payments = [];
    let unreadable = 0;

    for (const row of rows) {
        if (row.length === 0 || isCancelled(row)) continue;

        const date = parseSheetDate(row[PAYMENT_COL.DATE]);
        // Typed by hand, an amount can look like "₹3,000"
        const amount = Number(String(row[PAYMENT_COL.AMOUNT] ?? "").replace(/[₹,\s]/g, ""));
        if (!date || !(amount > 0)) {
            unreadable++;
            continue;
        }

        const memberId = row[PAYMENT_COL.MEMBER_ID];
        const key = `${memberId}|${date.getTime()}`;
        if (memberId && seen.has(key)) continue;
        seen.add(key);

        payments.push({
            date,
            amount,
            memberId,
            name: row[PAYMENT_COL.NAME] ?? "",
            type: row[PAYMENT_COL.TYPE] === PAYMENT_TYPE.RENEWAL ? PAYMENT_TYPE.RENEWAL : PAYMENT_TYPE.NEW,
            method: row[PAYMENT_COL.METHOD] ?? "",
            approvedBy: row[PAYMENT_COL.APPROVED_BY] ?? "",
        });
    }
    return { payments, unreadable };
}

// canCancel(payment) decides whether the page offers "Approved by mistake" for that payment
function buildCollectionReport(rows, { from, to }, canCancel) {
    const { payments: allPayments, unreadable } = readPayments(rows);
    const payments = allPayments
        .filter((payment) => payment.date >= from && payment.date <= to)
        .sort((a, b) => b.date - a.date);

    const isRenewal = (payment) => payment.type === PAYMENT_TYPE.RENEWAL;
    const amounts = [...new Set(payments.map((payment) => payment.amount))].sort((a, b) => a - b);
    const firstPayment = allPayments.reduce((first, { date }) => (first === null || date < first ? date : first), null);

    return {
        total: summarise(payments),
        newMembers: summarise(payments.filter((payment) => !isRenewal(payment))),
        renewals: summarise(payments.filter(isRenewal)),
        charges: amounts.map((fee) => ({ fee, ...summarise(payments.filter((payment) => payment.amount === fee)) })),
        months: listMonths(from, to).map((month) => {
            const inMonth = payments.filter((payment) => monthKey(payment.date) === month);
            return { month, ...summarise(inMonth), renewals: inMonth.filter(isRenewal).length };
        }),
        payments: payments.map((payment) => ({
            ...payment,
            date: toSheetDate(payment.date),
            canCancel: canCancel(payment),
        })),
        unreadable,
        recordsFrom: firstPayment && toSheetDate(firstPayment),
    };
}

module.exports = { parseReportRange, buildCollectionReport };
