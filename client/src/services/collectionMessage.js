import { MONTH_NAMES } from "./collectionPeriod";

export const formatRupees = (amount) => `₹${amount.toLocaleString("en-IN")}`;

export const formatEntries = (count) => `${count} ${count === 1 ? "entry" : "entries"}`;

// "2026-03" -> "March 2026", or only "March" when the whole report is about one year
export function formatMonth(month, withYear) {
    const [year, number] = month.split("-").map(Number);
    return withYear ? `${MONTH_NAMES[number - 1]} ${year}` : MONTH_NAMES[number - 1];
}

export function hasManyYears(months) {
    return new Set(months.map(({ month }) => month.slice(0, 4))).size > 1;
}

// The text the admin pastes into WhatsApp. One line per month, because WhatsApp does not show tables.
export function buildCollectionMessage(report, title) {
    const { total, newMembers, renewals, charges, months } = report;
    const withYear = hasManyYears(months);

    const lines = [
        "Dear Sir,",
        "",
        `Please find below the collection report for ${title}.`,
        "",
        `*Total Entries:* ${total.entries}`,
        `*Total Amount Collected:* ${formatRupees(total.amount)}`,
        "",
        `*New members:* ${newMembers.entries} (${formatRupees(newMembers.amount)})`,
        `*Renewals:* ${renewals.entries} (${formatRupees(renewals.amount)})`,
    ];

    if (charges.length > 0) {
        lines.push("", "*Breakdown of Charges:*");
        charges.forEach(({ fee, entries, amount }) => lines.push(`• ${formatEntries(entries)} @ ${formatRupees(fee)} = ${formatRupees(amount)}`));
    }

    if (months.length > 1) {
        lines.push("", "*Month-wise Collection:*");
        months.forEach(({ month, entries, amount, renewals: renewed }) => {
            const renewedText = renewed > 0 ? ` (${renewed} ${renewed === 1 ? "renewal" : "renewals"})` : "";
            lines.push(`${formatMonth(month, withYear)}: ${formatEntries(entries)}${renewedText}, ${formatRupees(amount)}`);
        });
        lines.push(`*Grand Total: ${formatEntries(total.entries)}, ${formatRupees(total.amount)}*`);
    }

    lines.push("", "Note: Counted by the date on which the fee was paid.", "", "Regards.");
    return lines.join("\n");
}
