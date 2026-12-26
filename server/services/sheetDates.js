// Dates as the sheet stores them ("DD-MM-YYYY", IST).

// Business dates are IST. Vercel runs in UTC, so read the date parts in Asia/Kolkata explicitly
// instead of using the local getters on new Date().
function getIstDateParts(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date);
    const partValue = (type) => Number(parts.find((part) => part.type === type).value);
    return { year: partValue("year"), month: partValue("month"), day: partValue("day") };
}

// Sheet date format: DD-MM-YYYY
function formatSheetDate({ year, month, day }) {
    return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
}

// For the local-midnight Dates that parseSheetDate, todayIst and addDays work with
function toSheetDate(date) {
    return formatSheetDate({ year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() });
}

// "DD-MM-YYYY" or "D-M-YYYY" (Sheets drops the zeros) -> Date at local midnight, comparable with todayIst().
// Returns null when the cell is empty or not a real date, so callers must skip the row instead of guessing.
function parseSheetDate(value) {
    const match = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(String(value ?? "").trim());
    if (!match) return null;
    const [day, month, year] = match.slice(1).map(Number);
    const date = new Date(year, month - 1, day);
    return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

function todayIst() {
    const { year, month, day } = getIstDateParts();
    return new Date(year, month - 1, day);
}

function addDays(date, days) {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
}

// 29-Feb rolls forward to 1-Mar
function addOneYear(date) {
    return new Date(date.getFullYear() + 1, date.getMonth(), date.getDate());
}

// Rounded, because a daylight-saving change makes a local day 23 or 25 hours long
function daysBetween(from, to) {
    const DAY_MS = 24 * 60 * 60 * 1000;
    return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

module.exports = { getIstDateParts, formatSheetDate, toSheetDate, parseSheetDate, todayIst, addDays, addOneYear, daysBetween };
