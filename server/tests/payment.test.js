const request = require("supertest");
const jwt = require("jsonwebtoken");
const { resetFakes, sheetsApi } = require("./helpers/fakes");
const { buildApp, memberRow, freezeClock, authToken } = require("./helpers/testUtils");
const { createPaymentToken } = require("../services/payment");

const app = buildApp();
const getPayment = (token) => request(app).get(`/user/payment/${token}`);
const onlineRow = (overrides) => memberRow({ fileId: "file-1", amount: "6000", mode: "Online", ...overrides });

beforeEach(() => {
    freezeClock("2026-11-10T10:00:00Z");
    resetFakes({ userRows: [onlineRow()] });
});

afterEach(() => jest.useRealTimers());

describe("GET /user/payment/:token", () => {
    test("returns the stored amount with a UPI link, a QR code and a WhatsApp link", async () => {
        const res = await getPayment(createPaymentToken("file-1"));

        expect(res.status).toBe(200);
        const { Data } = res.body;
        expect(Data).toMatchObject({ status: "pending", name: "Rahul Sharma", amount: 6000 });

        const upi = new URL(Data.upiLink);
        expect(Data.upiLink).toMatch(/^upi:\/\/pay\?pa=gym@testbank&/);
        expect(upi.searchParams.get("am")).toBe("6000.00");
        expect(upi.searchParams.get("cu")).toBe("INR");
        expect(upi.searchParams.get("tn")).toContain("Rahul Sharma");
        expect(Data.qrCode).toMatch(/^data:image\/png;base64,/);

        const whatsapp = new URL(Data.whatsappLink);
        expect(whatsapp.origin + whatsapp.pathname).toBe("https://wa.me/919000000000");
        expect(whatsapp.searchParams.get("text")).toBe(
            "Hello, I am Rahul Sharma. I have paid Rs 6000 for my Navyug Gym membership. I am attaching the payment screenshot. Please check it and confirm my membership. Thank you."
        );
    });

    test("does not expose the member's contact details", async () => {
        const res = await getPayment(createPaymentToken("file-1"));

        expect(JSON.stringify(res.body)).not.toMatch(/rahul@example\.com|9000000001/);
    });

    test("ignores an amount sent by the client", async () => {
        const res = await getPayment(createPaymentToken("file-1")).query({ amount: 1 });

        expect(res.body.Data.amount).toBe(6000);
    });

    test("reports an approved membership without payment details", async () => {
        resetFakes({ userRows: [onlineRow({ paid: "Yes" })] });

        const res = await getPayment(createPaymentToken("file-1"));

        expect(res.body.Data).toEqual({ status: "accepted", name: "Rahul Sharma" });
    });

    test.each([
        ["a tampered token", () => `${createPaymentToken("file-1")}x`],
        ["a token signed with another secret", () => jwt.sign({ fileId: "file-1" }, "wrong")],
        ["an admin login token", () => authToken()],
        ["an expired token", () => jwt.sign({ fileId: "file-1" }, process.env.PAYMENT_TOKEN_SECRET, { expiresIn: -10 })],
    ])("rejects %s without reading the sheet", async (_label, makeToken) => {
        const res = await getPayment(makeToken());

        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(sheetsApi.spreadsheets.values.get).not.toHaveBeenCalled();
    });

    test("the link works for as long as an unpaid application is kept", async () => {
        const token = createPaymentToken("file-1");

        freezeClock("2026-11-17T23:00:00Z");
        expect((await getPayment(token)).status).toBe(200);

        freezeClock("2026-11-18T11:00:00Z");
        expect((await getPayment(token)).status).toBe(401);
    });

    test("a payment token cannot be used as an admin login", async () => {
        const res = await request(app).get("/user/admin/feespending").set("auth_token", createPaymentToken("file-1"));

        expect(res.status).toBe(400);
    });

    test("returns 404 when the application no longer exists", async () => {
        resetFakes();

        const res = await getPayment(createPaymentToken("file-1"));

        expect(res.status).toBe(404);
    });

    test("returns 500 rather than a zero-amount QR when the stored amount is invalid", async () => {
        resetFakes({ userRows: [onlineRow({ amount: "" })] });

        const res = await getPayment(createPaymentToken("file-1"));

        expect(res.status).toBe(500);
    });
});
