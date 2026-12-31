const request = require("supertest");
const { store, resetFakes, sheetsApi, driveApi, sendMail } = require("./helpers/fakes");
const { buildApp, authToken, adminRow, memberRow, freezeClock } = require("./helpers/testUtils");
const { createPaymentToken, verifyPaymentToken } = require("../services/payment");
const { getRenewal } = require("../services/renewal");

const app = buildApp();
const asAdmin = (req) => req.set("auth_token", authToken());
const asCron = () => request(app).get("/user/cron/daily").set("Authorization", "Bearer test-cron-secret");

// Four days left on 10-11-2026; last year's fee was lower
const member = (overrides) => memberRow({
    paid: "Yes", fileId: "m1", address: "Apna Boys Hostel", start: "14-11-2025", end: "14-11-2026",
    amount: "2000", acceptedBy: "Old Admin", fiveDay: "Yes", expiryDay: "Yes", mode: "Offline", method: "Cash", paidOn: "14-11-2025", ...overrides,
});
const COLUMN_T = 19;

beforeEach(() => {
    freezeClock("2026-11-10T10:00:00Z");
    resetFakes({ userRows: [member()], adminRows: [adminRow({ name: "Test Admin" })] });
});

afterEach(() => jest.useRealTimers());

const expectNothingWritten = () => {
    expect(sheetsApi.spreadsheets.values.batchUpdate).not.toHaveBeenCalled();
    expect(sheetsApi.spreadsheets.values.update).not.toHaveBeenCalled();
    expect(sheetsApi.spreadsheets.values.append).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
};

describe("getRenewal", () => {
    test.each([
        ["six days left", { end: "16-11-2026" }, { canRenew: false, daysLeft: 6, opensOn: "11-11-2026", daysUntilOpen: 1 }],
        ["five days left", { end: "15-11-2026" }, { canRenew: true, daysLeft: 5, daysUntilOpen: 0, newStart: "15-11-2026", newEnd: "15-11-2027" }],
        ["the last day", { end: "10-11-2026" }, { canRenew: true, daysLeft: 0, newStart: "10-11-2026", newEnd: "10-11-2027" }],
        ["ended yesterday: starts today", { end: "09-11-2026" }, { canRenew: true, daysLeft: -1, newStart: "10-11-2026", newEnd: "10-11-2027" }],
        ["asked before the end, approved after it: no day is lost", { end: "08-11-2026", renewalRequest: "07-11-2026" }, { isRequested: true, newStart: "08-11-2026", newEnd: "08-11-2027" }],
        ["asked after the end: starts on the day of approval", { end: "06-11-2026", renewalRequest: "08-11-2026" }, { isRequested: true, newStart: "10-11-2026" }],
        ["a seven-day-old request still counts", { renewalRequest: "03-11-2026" }, { isRequested: true, requestedOn: "03-11-2026" }],
        ["an eight-day-old request does not", { renewalRequest: "02-11-2026" }, { isRequested: false, requestedOn: null, paymentMode: null }],
        ["the sheet dropped the zeros", { end: "9-11-2026", renewalRequest: "9-11-2026" }, { isRequested: true, newStart: "09-11-2026" }],
        ["a leap day rolls to 1 March", { end: "29-02-2028", renewalRequest: "" }, { newStart: "29-02-2028", newEnd: "01-03-2029" }],
    ])("%s", (_label, overrides, expected) => {
        expect(getRenewal(member(overrides))).toMatchObject(expected);
    });

    test.each([
        ["Apna Boys Hostel", "2000", 3000],
        ["Dongri, Mumbai", "5000", 6000],
        ["Thane", "3000", 6000],
    ])("charges today's fee for the address, not last year's: %s", (address, amount, fee) => {
        expect(getRenewal(member({ address, amount })).amount).toBe(fee);
    });

    test.each([
        ["an unpaid application", { paid: "No" }],
        ["an unreadable end date", { end: "soon" }],
    ])("is null for %s", (_label, overrides) => {
        expect(getRenewal(member(overrides))).toBeNull();
    });

    test("is null for a cleared row", () => {
        expect(getRenewal([])).toBeNull();
    });
});

describe("POST /user/renewal/check", () => {
    const check = (body) => request(app).post("/user/renewal/check").send(body);

    test("offers the renewal when email and mobile both match, ignoring the case of the email", async () => {
        const res = await check({ email: " RAHUL@example.com ", mobileNo: "9000000001" });

        expect(res.status).toBe(200);
        expect(res.body.Data.renewal).toMatchObject({ name: "Rahul Sharma", canRenew: true, daysLeft: 4, amount: 3000, newStart: "14-11-2026", newEnd: "14-11-2027" });
        expect(verifyPaymentToken(res.body.Data.renewal.token)).toBe("m1");
        expectNothingWritten();
    });

    test("does not hand out a token before the renewal opens", async () => {
        resetFakes({ userRows: [member({ end: "30-11-2026" })] });

        const res = await check({ email: "rahul@example.com", mobileNo: "9000000001" });

        expect(res.body.Data.renewal).toMatchObject({ canRenew: false, opensOn: "25-11-2026", daysUntilOpen: 15, token: null });
    });

    test.each([
        ["the mobile number is someone else's", { mobileNo: "9111111111" }, {}],
        ["the email is unknown", { email: "new@example.com" }, {}],
        ["the application is not approved yet", {}, { paid: "No" }],
        ["the mobile number is missing", { mobileNo: undefined }, {}],
    ])("reveals nothing when %s", async (_label, body, row) => {
        resetFakes({ userRows: [member(row)] });

        const res = await check({ email: "rahul@example.com", mobileNo: "9000000001", ...body });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ success: true, Data: { renewal: null } });
    });

    test("returns 500 when the sheet cannot be read", async () => {
        sheetsApi.spreadsheets.values.get.mockRejectedValue(new Error("boom"));

        const res = await check({ email: "rahul@example.com", mobileNo: "9000000001" });

        expect(res.status).toBe(500);
    });
});

describe("POST /user/signup by an approved member", () => {
    const signup = (fields) => {
        const values = { fName: "Rahul", email: "rahul@example.com", mobileNo: "9000000001", address: "Thane", paymentMode: "Online", ...fields };
        const req = request(app).post("/user/signup");
        Object.entries(values).forEach(([key, value]) => req.field(key, value));
        return req.attach("uPhoto", Buffer.from("jpg"), { filename: "photo.jpg", contentType: "image/jpeg" });
    };

    test("offers the renewal and saves nothing", async () => {
        const res = await signup();

        expect(res.status).toBe(409);
        expect(res.body.Renewal).toMatchObject({ canRenew: true, newEnd: "14-11-2027" });
        expect(driveApi.files.create).not.toHaveBeenCalled();
        expectNothingWritten();
    });

    test("shows no membership details when the mobile number differs", async () => {
        const res = await signup({ mobileNo: "9111111111" });

        expect(res.status).toBe(409);
        expect(res.body.Renewal).toBeUndefined();
        expect(res.body.Error).toMatch(/already registered/);
    });
});

describe("POST /user/renewal/request", () => {
    const ask = (body) => request(app).post("/user/renewal/request").send({ token: createPaymentToken("m1"), paymentMode: "Online", ...body });

    test("saves only the request date and the payment choice", async () => {
        const before = member();

        const res = await ask();

        expect(res.status).toBe(200);
        expect(res.body.Data.paymentMode).toBe("Online");
        expect(verifyPaymentToken(res.body.Data.paymentToken)).toBe("m1");
        const after = store.UserData[1];
        expect(after[COLUMN_T]).toBe("10-11-2026");
        expect(after[16]).toBe("Online");
        expect(after.filter((_cell, i) => i !== COLUMN_T && i !== 16)).toEqual(before.filter((_cell, i) => i !== COLUMN_T && i !== 16));
        expect(sendMail).not.toHaveBeenCalled();
    });

    test("asking again keeps the first date and can change the payment choice", async () => {
        resetFakes({ userRows: [member({ renewalRequest: "08-11-2026", mode: "Online" })] });

        const res = await ask({ paymentMode: "Offline" });

        expect(res.status).toBe(200);
        expect(store.UserData[1][COLUMN_T]).toBe("08-11-2026");
        expect(store.UserData[1][16]).toBe("Offline");
    });

    test.each([
        ["a forged token", { token: "abc" }, {}, 401],
        ["an unknown payment choice", { paymentMode: "Card" }, {}, 400],
        ["more than five days left", {}, { end: "30-11-2026" }, 409],
        ["an application that is not approved", {}, { paid: "No" }, 409],
        ["a member who no longer exists", {}, { fileId: "someone-else" }, 404],
    ])("refuses %s", async (_label, body, row, status) => {
        resetFakes({ userRows: [member(row)] });

        const res = await ask(body);

        expect(res.status).toBe(status);
        expect(res.body.success).toBe(false);
        expectNothingWritten();
    });

    test("the payment page then shows the new fee, and the WhatsApp text says renewal", async () => {
        const { body } = await ask();

        const res = await request(app).get(`/user/payment/${body.Data.paymentToken}`);

        expect(res.body.Data).toMatchObject({ status: "pending", name: "Rahul Sharma", amount: 3000 });
        expect(decodeURIComponent(res.body.Data.whatsappLink)).toContain("I have paid Rs 3000 for my Navyug Gym membership renewal.");
    });
});

describe("the admin's list of waiting requests", () => {
    test("puts renewals before new applications and leaves other members out", async () => {
        resetFakes({
            userRows: [
                memberRow({ fileId: "application" }),
                member({ fileId: "renewal", renewalRequest: "09-11-2026" }),
                member({ fileId: "old-request", renewalRequest: "01-11-2026" }),
                member({ fileId: "member" }),
                [],
            ],
        });

        const res = await asAdmin(request(app).get("/user/admin/feespending"));

        expect(res.body.Data.map((row) => row[4])).toEqual(["renewal", "application"]);
    });
});

describe("GET /user/admin/renewal/:id", () => {
    const details = (id = "m1") => asAdmin(request(app).get(`/user/admin/renewal/${id}`));

    test("returns the new dates, fee and QR code, and changes nothing", async () => {
        const res = await details();

        expect(res.status).toBe(200);
        expect(res.body.Data).toMatchObject({ canRenew: true, endDate: "14-11-2026", newStart: "14-11-2026", newEnd: "14-11-2027", amount: 3000 });
        expect(res.body.Data.qrCode).toMatch(/^data:image\/png/);
        expectNothingWritten();
    });

    test("has no QR code before the renewal opens", async () => {
        resetFakes({ userRows: [member({ end: "30-11-2026" })] });

        const res = await details();

        expect(res.body.Data).toMatchObject({ canRenew: false, opensOn: "25-11-2026", daysUntilOpen: 15, qrCode: null });
    });

    test("needs an admin login, and answers 404 for an unknown member", async () => {
        expect((await request(app).get("/user/admin/renewal/m1")).status).toBe(404);
        expect((await details("missing")).status).toBe(404);
    });
});

describe("PUT /user/admin/renewal/:id", () => {
    const renew = (body, id = "m1") => asAdmin(request(app).put(`/user/admin/renewal/${id}`)).send({ paymentMethod: "UPI", endDate: "14-11-2026", ...body });

    test("moves the dates on by a year, records the payment, resets the reminders and empties the request", async () => {
        resetFakes({ userRows: [memberRow({ fileId: "other" }), member({ renewalRequest: "09-11-2026" })], adminRows: [adminRow({ name: "Test Admin" })] });

        const res = await renew();

        expect(res.status).toBe(200);
        expect(store.UserData[2]).toEqual([
            "rahul sharma", "rahul@example.com", "9000000001", "Apna Boys Hostel", "m1", "14-11-2026", "14-11-2027",
            "01-01-2000", "26", "O+", "Morning", "Yes", 3000, "Test Admin", "No", "No", "Online", "UPI", "10-11-2026", "",
        ]);
        expect(store.UserData[1]).toEqual(memberRow({ fileId: "other" }));
        expect(res.body.Data).toMatchObject({ newEnd: "14-11-2027", isReceiptSent: true });
        // The page replaces its copy of the row with this one
        expect(res.body.Data.member.map(String)).toEqual(store.UserData[2].slice(0, 19).map(String));
    });

    test("records cash as an offline payment", async () => {
        await renew({ paymentMethod: "Cash" });

        expect(store.UserData[1].slice(16, 18)).toEqual(["Offline", "Cash"]);
    });

    test("emails the receipt with the renewal text", async () => {
        await renew();

        expect(sendMail).toHaveBeenCalledTimes(1);
        const mail = sendMail.mock.calls[0][0];
        expect(mail.to).toBe("rahul@example.com");
        expect(mail.subject).toBe("Your Navyug Gym Membership is Renewed");
        expect(mail.text).toContain("Dear Rahul");
        expect(mail.text).toContain("from 14-11-2026 to 14-11-2027");
        expect(mail.text).toContain("gym-contact@example.com");
        expect(mail.attachments[0].filename).toBe("gym-renewal-receipt.pdf");
    });

    test("keeps the renewal and says so when the receipt email fails", async () => {
        sendMail.mockRejectedValue(new Error("smtp down"));

        const res = await renew();

        expect(res.status).toBe(200);
        expect(res.body.Data.isReceiptSent).toBe(false);
        expect(store.UserData[1][6]).toBe("14-11-2027");
    });

    test("a second admin with the old end date cannot add another year", async () => {
        await renew();
        const res = await renew();

        expect(res.status).toBe(409);
        expect(res.body.Error).toBe("This member is already renewed till 14-11-2027.");
        expect(store.UserData[1][6]).toBe("14-11-2027");
        expect(sendMail).toHaveBeenCalledTimes(1);
    });

    test.each([
        ["more than five days left", { endDate: "30-11-2026" }, { end: "30-11-2026" }, 409],
        ["an unknown payment method", { paymentMethod: "Card" }, {}, 422],
        ["an application that is not approved", {}, { paid: "No" }, 404],
        ["an unknown member", {}, { fileId: "someone-else" }, 404],
    ])("refuses %s", async (_label, body, row, status) => {
        resetFakes({ userRows: [member(row)], adminRows: [adminRow()] });

        const res = await renew(body);

        expect(res.status).toBe(status);
        expectNothingWritten();
    });

    test("needs an admin login", async () => {
        const res = await request(app).put("/user/admin/renewal/m1").send({ paymentMethod: "UPI", endDate: "14-11-2026" });

        expect(res.status).toBe(404);
        expectNothingWritten();
    });

    test("sends no receipt when the sheet write fails", async () => {
        sheetsApi.spreadsheets.values.batchUpdate.mockRejectedValue(new Error("write failed"));

        const res = await renew();

        expect(res.status).toBe(500);
        expect(sendMail).not.toHaveBeenCalled();
    });
});

describe("DELETE /user/admin/renewal/:id (not paid)", () => {
    const cancel = (id = "m1") => asAdmin(request(app).delete(`/user/admin/renewal/${id}`));

    test("removes only the request: the member, dates and photo stay", async () => {
        resetFakes({ userRows: [member({ renewalRequest: "09-11-2026" })] });

        const res = await cancel();

        expect(res.status).toBe(200);
        expect(store.UserData[1]).toEqual(member({ renewalRequest: "" }));
        expect(driveApi.files.delete).not.toHaveBeenCalled();
        expect(sheetsApi.spreadsheets.values.clear).not.toHaveBeenCalled();
    });

    test("answers 404 when there is no request", async () => {
        expect((await cancel()).status).toBe(404);
        expect((await cancel("missing")).status).toBe(404);
        expectNothingWritten();
    });
});

describe("the daily job", () => {
    test("does not delete an ended member who is waiting for approval", async () => {
        resetFakes({
            userRows: [
                member({ fileId: "waiting", end: "01-11-2026", renewalRequest: "05-11-2026" }),
                member({ fileId: "forgotten", end: "01-11-2026", renewalRequest: "02-11-2026" }),
                member({ fileId: "ended", end: "01-11-2026" }),
            ],
        });

        const res = await asCron();

        expect(res.body.Data.purge).toEqual({ removed: 2, failed: 0 });
        expect(store.UserData[1][4]).toBe("waiting");
        expect(store.UserData[2]).toEqual([]);
        expect(store.UserData[3]).toEqual([]);
    });

    test("sends no reminder to a member who has already asked to renew", async () => {
        resetFakes({ userRows: [member({ end: "15-11-2026", fiveDay: "No", renewalRequest: "10-11-2026" })] });

        await asCron();

        expect(sendMail).not.toHaveBeenCalled();
    });

    test.each([["15-11-2026"], ["10-11-2026"]])("reminders (end date %s) explain the online renewal instead of a new form", async (end) => {
        resetFakes({ userRows: [member({ end, fiveDay: "No", expiryDay: "No" })] });

        await asCron();

        const { text } = sendMail.mock.calls[0][0];
        expect(text).toContain("enter the same email and mobile number");
        expect(text).toContain("gym-contact@example.com");
        expect(text).not.toMatch(/fill out the form/);
    });

    test("a renewed member gets next year's reminder", async () => {
        await asAdmin(request(app).put("/user/admin/renewal/m1")).send({ paymentMethod: "Cash", endDate: "14-11-2026" });
        sendMail.mockClear();
        freezeClock("2027-11-09T10:00:00Z");

        await asCron();

        expect(sendMail).toHaveBeenCalledTimes(1);
        expect(sendMail.mock.calls[0][0].subject).toMatch(/Expire in 5 Days/);
    });
});
