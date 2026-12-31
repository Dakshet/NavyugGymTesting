const { getMembershipFee } = require("./addressPricing");
const { COL } = require("./userColumns");
const { toSheetDate, parseSheetDate, todayIst, addDays, addOneYear, daysBetween } = require("./sheetDates");

// Opens on the day the first reminder email goes out
const RENEWAL_OPENS_DAYS = 5;
// A request waits this long for the admin, the same as a new unpaid application
const RENEWAL_KEEP_DAYS = 7;

// Everything the member and the admin need to know about renewing this row today.
// Returns null when the row is not an approved member or its end date is unreadable.
function getRenewal(row, today = todayIst()) {
    if (row.length === 0 || row[COL.PAID] !== "Yes") return null;

    const endDate = parseSheetDate(row[COL.END_DATE]);
    if (!endDate) return null;

    const requestDate = parseSheetDate(row[COL.RENEWAL_REQUEST]);
    const isRequested = requestDate !== null && today <= addDays(requestDate, RENEWAL_KEEP_DAYS);
    const opensOn = addDays(endDate, -RENEWAL_OPENS_DAYS);

    // Someone who asked before the end keeps every remaining day, even if the admin approves later.
    // Someone who asked after it starts on the day of approval.
    const askedOn = isRequested ? requestDate : today;
    const newStart = askedOn <= endDate ? endDate : today;

    return {
        endDate: row[COL.END_DATE],
        daysLeft: daysBetween(today, endDate),
        canRenew: isRequested || today >= opensOn,
        opensOn: toSheetDate(opensOn),
        daysUntilOpen: Math.max(0, daysBetween(today, opensOn)),
        isRequested,
        requestedOn: isRequested ? row[COL.RENEWAL_REQUEST] : null,
        paymentMode: isRequested ? row[COL.PAYMENT_MODE] : null,
        newStart: toSheetDate(newStart),
        newEnd: toSheetDate(addOneYear(newStart)),
        // From the address, because older rows still hold last year's fee
        amount: getMembershipFee(row[COL.ADDRESS]),
    };
}

module.exports = { getRenewal };
