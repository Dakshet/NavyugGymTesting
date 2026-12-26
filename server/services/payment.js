const jwt = require("jsonwebtoken");
const QRCode = require("qrcode");

// Outlives the 7 days an unpaid application is kept (UNPAID_KEEP_DAYS in the controller); change them together
const PAYMENT_TOKEN_EXPIRATION = "8d";
const GYM_NAME = "Navyug Gym";

function requireEnv(name) {
    const value = process.env[name];
    if (!value) {
        throw new Error(`${name} is not set`);
    }
    return value;
}

// Called before an online signup is saved, so nobody is sent to a payment page that cannot work.
function assertPaymentConfigured() {
    ["PAYMENT_TOKEN_SECRET", "GYM_UPI_ID", "GYM_WHATSAPP_NUMBER"].forEach(requireEnv);
}

// Signed with its own secret, so a payment link can never pass as an admin login.
function createPaymentToken(fileId) {
    return jwt.sign({ fileId }, requireEnv("PAYMENT_TOKEN_SECRET"), { expiresIn: PAYMENT_TOKEN_EXPIRATION });
}

// Returns the member's file ID, or null for a forged or expired token.
function verifyPaymentToken(token) {
    const secret = requireEnv("PAYMENT_TOKEN_SECRET");
    try {
        return jwt.verify(token, secret, { algorithms: ["HS256"] }).fileId ?? null;
    } catch (error) {
        return null;
    }
}

function buildUpiLink(amount, memberName) {
    // The "@" in the UPI ID stays unencoded because some UPI apps do not decode it
    const params = [
        `pa=${requireEnv("GYM_UPI_ID")}`,
        `pn=${encodeURIComponent(GYM_NAME)}`,
        `am=${amount.toFixed(2)}`,
        "cu=INR",
        `tn=${encodeURIComponent(`${GYM_NAME} ${memberName}`)}`,
    ];
    return `upi://pay?${params.join("&")}`;
}

function buildWhatsappLink(amount, memberName, isRenewal) {
    const text = `Hello, I am ${memberName}. I have paid Rs ${amount} for my ${GYM_NAME} membership${isRenewal ? " renewal" : ""}. I am attaching the payment screenshot. Please check it and confirm my membership. Thank you.`;
    return `https://wa.me/${requireEnv("GYM_WHATSAPP_NUMBER")}?text=${encodeURIComponent(text)}`;
}

async function buildPaymentDetails(amount, memberName, isRenewal = false) {
    const upiLink = buildUpiLink(amount, memberName);
    const qrCode = await QRCode.toDataURL(upiLink, { width: 320, margin: 2 });
    return { amount, upiLink, qrCode, whatsappLink: buildWhatsappLink(amount, memberName, isRenewal) };
}

module.exports = { assertPaymentConfigured, createPaymentToken, verifyPaymentToken, buildPaymentDetails };
