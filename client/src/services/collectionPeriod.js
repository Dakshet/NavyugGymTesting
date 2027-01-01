// The periods of the collection report. Dates travel as "YYYY-MM-DD", the format of a date input.
export const PERIOD = { MONTH: "month", LAST_MONTH: "lastMonth", YEAR: "year", DATES: "dates" };
export const FIRST_YEAR = 2023;
export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const pad = (number) => String(number).padStart(2, "0");

// The gym's "today", also when the admin's phone is set to another time zone
export function getIstToday(now = new Date()) {
    const [year, month] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" })
        .format(now).split("-").map(Number);
    return { year, month };
}

// Newest first
export function listYears(currentYear) {
    return Array.from({ length: currentYear - FIRST_YEAR + 1 }, (_, index) => currentYear - index);
}

function monthRange(year, month) {
    const lastDay = new Date(year, month, 0).getDate();
    return {
        from: `${year}-${pad(month)}-01`,
        to: `${year}-${pad(month)}-${pad(lastDay)}`,
        title: `${MONTH_NAMES[month - 1]} ${year}`,
    };
}

// "2026-07-20" -> "20 July 2026"
function formatLongDate(isoDate) {
    const [year, month, day] = isoDate.split("-").map(Number);
    return `${day} ${MONTH_NAMES[month - 1]} ${year}`;
}

// Returns { from, to, title }, or null while the choice is not complete
export function getPeriodRange({ period, year, month, from, to }, today = getIstToday()) {
    switch (period) {
        case PERIOD.MONTH:
            return monthRange(year, month);
        case PERIOD.LAST_MONTH:
            return today.month === 1 ? monthRange(today.year - 1, 12) : monthRange(today.year, today.month - 1);
        case PERIOD.YEAR:
            return { from: `${year}-01-01`, to: `${year}-12-31`, title: `the year ${year}` };
        default:
            return from && to && from <= to ? { from, to, title: `${formatLongDate(from)} to ${formatLongDate(to)}` } : null;
    }
}
