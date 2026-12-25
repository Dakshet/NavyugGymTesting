// The membership fee depends on where the member lives. Patterns come from the addresses
// members have actually typed, so they cover the common spellings and abbreviations.

const CAMPUS_FEE = 3000;
const NEARBY_FEE = 6000;

// Named hostels, quarters and colleges that exist only on the JJ campus
const CAMPUS_BUILDINGS = [
    /\bap(na|nea|ana) boys?\b/, /\babh\b/,
    /\brm (bh?a+t+|boys?)\b/,
    /\bold boys? hostel\b/, /\bobh\b/,
    /\bnurs(es|ing)( boys?)? ?hostel\b/, /\bboys nursing hostel\b/,
    /\bcollege of nursing\b/, /\binstitute of nursing\b/,
    /\bgrant (govern?ment |goverment )?medical\b/, /\bggmc/,
    /\brmo (hostel|quarters?)\b/, /\bbms (hostel|quarters?)\b/,
    /\bcement cha/, /\bb[a-z]*ramji cha/, /\bbaithi cha/, /\bjj ?(hospital )?(campus|compo?und)\b/,
];

// These win over a general mention of the hospital, so "JJ Hospital, Dongri" is not charged as campus
const NEARBY_AREAS = [
    /\bdongri\b/, /\bnoor ?ba[ug]g?h?\b/, /\bnagpada\b/, /\bum[ae]r ?khadi\b/, /\bgirga(on|um)\b/,
    /\bsandhurst\b/, /\bchinch ?bund[ae]r\b/, /\bseva nik/, /\bramchandra bhatt\b/,
];

// Any other mention of the hospital itself
const CAMPUS_GENERAL = [/\bjj ?hosp/, /\bjjh\b/];

const CAMPUS_LANDMARK = /\b(near|opp|oppo|opposite|behind|beside|next to|front of) (sir )?jj ?(hospital|campus|compo?und)?( (campus|compo?und))?/g;

function normalizeAddress(address) {
    return String(address ?? "")
        .toLowerCase()
        .replace(/['’]/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        // "j j hospital" -> "jj hospital", "r m bhatt" -> "rm bhatt"
        .replace(/\b([a-z]) (?=[a-z]\b)/g, "$1")
        .replace(/\bjamsh?[a-z]+ je+j[a-z]+/g, "jj")
        // "near JJ hospital" describes a neighbour of the campus, not a resident
        .replace(CAMPUS_LANDMARK, " ");
}

// Returns the fee in rupees. Only the JJ campus gets the lower fee; every other address pays the full one.
function getMembershipFee(address) {
    const text = normalizeAddress(address);
    const matches = (patterns) => patterns.some((pattern) => pattern.test(text));

    if (matches(CAMPUS_BUILDINGS)) return CAMPUS_FEE;
    if (matches(NEARBY_AREAS)) return NEARBY_FEE;
    if (matches(CAMPUS_GENERAL)) return CAMPUS_FEE;
    return NEARBY_FEE;
}

module.exports = { getMembershipFee, CAMPUS_FEE, NEARBY_FEE };
