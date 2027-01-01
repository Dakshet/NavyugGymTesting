// UserData column positions (0-based). Keep in step with CLAUDE.md section 5.
const COL = {
    NAME: 0, EMAIL: 1, MOBILE: 2, ADDRESS: 3, FILE_ID: 4, START_DATE: 5, END_DATE: 6,
    PAID: 11, AMOUNT: 12, ACCEPTED_BY: 13, PAYMENT_MODE: 16, PAYMENT_METHOD: 17, PAYMENT_DATE: 18, RENEWAL_REQUEST: 19,
};
const LAST_COLUMN = "T";
const PAYMENT_MODE = { ONLINE: "Online", OFFLINE: "Offline" };
const PAYMENT_METHOD = { UPI: "UPI", CASH: "Cash" };

module.exports = { COL, LAST_COLUMN, PAYMENT_MODE, PAYMENT_METHOD };
