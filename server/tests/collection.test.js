const request = require("supertest");
const { store, resetFakes, sheetsApi, driveApi, sendMail } = require("./helpers/fakes");
const { buildApp, authToken, adminRow, memberRow, freezeClock } = require("./helpers/testUtils");

const app = buildApp();
const OWNER = adminRow({ name: "Gym Owner", email: "owner@example.com" });
const asAdmin = (req) => req.set("auth_token", authToken());
const report = (from, to) => asAdmin(request(app).get("/user/admin/collection").query({ from, to }));
const payment = ({ date = "05-03-2026", name = "rahul sharma", type = "New", amount = 3000, method = "Cash", by = "Gym Owner", id = "file-1", status = "Paid" } = {}) =>
    [date, name, type, amount, method, by, id, status, "", ""];
const savedPayments = () => store.Payments.slice(1);
const failOnPayments = (method) => {
    const original = sheetsApi.spreadsheets.values[method].getMockImplementation();
    sheetsApi.spreadsheets.values[method].mockImplementation(async (params) => {
        if (params.range.startsWith("Payments")) throw new Error("Unable to parse range: Payments");
        return original(params);
    });
};

beforeEach(() => freezeClock("2026-11-10T10:00:00Z"));
afterEach(() => jest.useRealTimers());

describe("who may see the collection report", () => {
    test.each([
        ["owner@example.com", true],
        ["OWNER@example.com ", true],
        ["someone@example.com", false],
        ["", false],
    ])("admin with the email %p: %p", async (email, allowed) => {
        resetFakes({ adminRows: [adminRow({ email })] });

        const access = await asAdmin(request(app).get("/user/admin/access"));
        const res = await report("2026-01-01", "2026-12-31");
        const cancel = await asAdmin(request(app).put("/user/admin/collection/cancel/file-1"));

        expect(access.body.Data).toEqual({ canViewCollection: allowed });
        expect(res.status).toBe(allowed ? 200 : 403);
        expect(cancel.status).toBe(allowed ? 409 : 403);
    });

    test("nobody gets in while the setting is missing", async () => {
        const original = process.env.REPORT_ADMIN_EMAILS;
        delete process.env.REPORT_ADMIN_EMAILS;
        try {
            resetFakes({ adminRows: [OWNER] });
            expect((await report("2026-01-01", "2026-12-31")).status).toBe(403);
        } finally {
            process.env.REPORT_ADMIN_EMAILS = original;
        }
    });

    test("a login that is no longer in AdminData is refused", async () => {
        resetFakes({ adminRows: [adminRow({ mobile: "9111111111", email: "owner@example.com" })] });

        expect((await report("2026-01-01", "2026-12-31")).status).toBe(403);
    });

    test("needs a login", async () => {
        expect((await request(app).get("/user/admin/collection")).status).toBe(404);
        expect((await request(app).get("/user/admin/access")).status).toBe(404);
        expect((await request(app).put("/user/admin/collection/cancel/file-1")).status).toBe(404);
    });
});

describe("GET /user/admin/collection", () => {
    const PAYMENTS = [
        payment({ id: "a", date: "31-12-2025" }),
        payment({ id: "b", date: "01-01-2026" }),
        payment({ id: "c", date: "5-3-2026", amount: "6000" }),
        payment({ id: "b", date: "20-07-2026", type: "Renewal" }),
        payment({ id: "d", date: "20-12-2026", type: "Renewal", amount: "₹6,000" }),
        payment({ id: "e", date: "31-12-2026" }),
        payment({ id: "f", date: "01-01-2027" }),
    ];

    beforeEach(() => resetFakes({ adminRows: [OWNER], paymentRows: PAYMENTS }));

    test("a year: totals, new and renewed members, fees and all twelve months", async () => {
        const { body } = await report("2026-01-01", "2026-12-31");

        expect(body.Data.total).toEqual({ entries: 5, amount: 21000 });
        expect(body.Data.newMembers).toEqual({ entries: 3, amount: 12000 });
        expect(body.Data.renewals).toEqual({ entries: 2, amount: 9000 });
        expect(body.Data.charges).toEqual([{ fee: 3000, entries: 3, amount: 9000 }, { fee: 6000, entries: 2, amount: 12000 }]);
        expect(body.Data.months).toHaveLength(12);
        expect(body.Data.months[0]).toEqual({ month: "2026-01", entries: 1, amount: 3000, renewals: 0 });
        expect(body.Data.months[1]).toEqual({ month: "2026-02", entries: 0, amount: 0, renewals: 0 });
        expect(body.Data.months[11]).toEqual({ month: "2026-12", entries: 2, amount: 9000, renewals: 1 });
        expect(body.Data.recordsFrom).toBe("31-12-2025");
    });

    test("one month", async () => {
        const { body } = await report("2026-03-01", "2026-03-31");

        expect(body.Data.total).toEqual({ entries: 1, amount: 6000 });
        expect(body.Data.months).toEqual([{ month: "2026-03", entries: 1, amount: 6000, renewals: 0 }]);
    });

    test("from 20 July to 20 December includes both days", async () => {
        const { body } = await report("2026-07-20", "2026-12-20");

        expect(body.Data.total).toEqual({ entries: 2, amount: 9000 });
        expect(body.Data.months.map(({ month }) => month)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
        expect(body.Data.payments.map(({ date }) => date)).toEqual(["20-12-2026", "20-07-2026"]);
    });

    test("a year without records is zero, not an error", async () => {
        const res = await report("2023-01-01", "2023-12-31");

        expect(res.status).toBe(200);
        expect(res.body.Data.total).toEqual({ entries: 0, amount: 0 });
        expect(res.body.Data.charges).toEqual([]);
    });

    test("an empty tab works", async () => {
        resetFakes({ adminRows: [OWNER] });

        const { body } = await report("2026-01-01", "2026-12-31");

        expect(body.Data).toMatchObject({ total: { entries: 0, amount: 0 }, recordsFrom: null, unreadable: 0 });
    });

    test("leaves out cancelled and doubled payments, and counts the lines it cannot read", async () => {
        resetFakes({
            adminRows: [OWNER],
            paymentRows: [
                payment({ id: "a" }), payment({ id: "a" }),
                payment({ id: "b", status: "cancelled" }),
                payment({ id: "c", status: "" }),
                payment({ id: "d", date: "March" }),
                payment({ id: "e", amount: "" }),
                [],
            ],
        });

        const { body } = await report("2026-03-01", "2026-03-31");

        expect(body.Data.total).toEqual({ entries: 2, amount: 6000 });
        expect(body.Data.unreadable).toBe(2);
    });

    test.each([
        [undefined, undefined, /choose both dates/],
        ["2026-02-30", "2026-03-01", /choose both dates/],
        ["2026-03-02", "2026-03-01", /before the To date/],
        ["2010-01-01", "2026-01-01", /shorter than 10 years/],
    ])("refuses %s to %s with 422, which the website does not read as an expired login", async (from, to, message) => {
        const res = await report(from, to);

        expect(res.status).toBe(422);
        expect(res.body.Error).toMatch(message);
    });

    test("says so when the Payments tab cannot be read, instead of showing zero", async () => {
        failOnPayments("get");

        const res = await report("2026-01-01", "2026-12-31");

        expect(res.status).toBe(500);
        expect(res.body.Error).toMatch(/could not be read/);
    });

    test("changes nothing", async () => {
        await report("2026-01-01", "2026-12-31");

        ["update", "batchUpdate", "append", "clear"].forEach((method) => expect(sheetsApi.spreadsheets.values[method]).not.toHaveBeenCalled());
    });
});

describe("approvals and renewals are recorded", () => {
    const approve = () => asAdmin(request(app).put("/user/admin/feesaccept/file-1"));
    const renew = () => asAdmin(request(app).put("/user/admin/renewal/file-1")).send({ paymentMethod: "UPI", endDate: "12-11-2026" });
    const ENDING = { paid: "Yes", amount: "2000", address: "Apna Boys Hostel", start: "12-11-2025", end: "12-11-2026", acceptedBy: "Old Admin" };

    test("an approval adds exactly one payment", async () => {
        resetFakes({ userRows: [memberRow({ amount: "3000", mode: "Offline" })], adminRows: [OWNER] });

        await approve();
        await approve();

        expect(savedPayments()).toEqual([["10-11-2026", "rahul sharma", "New", 3000, "Cash", "Gym Owner", "file-1", "Paid", "", ""]]);
    });

    test("an approval is kept, and the admin told, when the payment cannot be recorded", async () => {
        resetFakes({ userRows: [memberRow({ amount: "3000" })], adminRows: [OWNER] });
        failOnPayments("append");

        const res = await approve();

        expect(res.status).toBe(200);
        expect(res.body.Data).toMatch(/not in the collection report yet/);
        expect(store.UserData[1][11]).toBe("Yes");
        expect(sendMail).toHaveBeenCalledTimes(1);
    });

    test("names both problems when the receipt fails too", async () => {
        resetFakes({ userRows: [memberRow({ amount: "3000" })], adminRows: [OWNER] });
        failOnPayments("append");
        sendMail.mockRejectedValue(new Error("smtp down"));

        const { body } = await approve();

        expect(body.Data).toMatch(/not in the collection report yet.*receipt email could not be sent/);
    });

    test("nothing is recorded when the approval itself fails", async () => {
        resetFakes({ userRows: [memberRow({ amount: "3000" })], adminRows: [OWNER] });
        sheetsApi.spreadsheets.values.batchUpdate.mockRejectedValue(new Error("write failed"));

        expect((await approve()).status).toBe(500);
        expect(savedPayments()).toEqual([]);
    });

    test("a renewal adds a second payment and keeps the first", async () => {
        resetFakes({ userRows: [memberRow(ENDING)], adminRows: [OWNER], paymentRows: [payment({ date: "12-11-2025", amount: 2000 })] });

        const res = await renew();

        expect(res.body.Data.isPaymentSaved).toBe(true);
        expect(savedPayments().map((row) => row.slice(0, 5))).toEqual([
            ["12-11-2025", "rahul sharma", "New", 2000, "Cash"],
            ["10-11-2026", "rahul sharma", "Renewal", 3000, "UPI"],
        ]);
    });

    test("a renewal first saves an old payment that was never recorded", async () => {
        resetFakes({ userRows: [memberRow(ENDING)], adminRows: [OWNER] });

        await renew();

        expect(savedPayments().map((row) => [row[0], row[2], row[3], row[5]])).toEqual([
            ["12-11-2025", "New", 2000, "Old Admin"],
            ["10-11-2026", "Renewal", 3000, "Gym Owner"],
        ]);
    });

    test("a renewal changes nothing when the old payment cannot be saved", async () => {
        resetFakes({ userRows: [memberRow(ENDING)], adminRows: [OWNER] });
        failOnPayments("get");

        const res = await renew();

        expect(res.status).toBe(500);
        expect(res.body.Error).toMatch(/nothing was changed/);
        expect(store.UserData[1]).toEqual(memberRow(ENDING));
        expect(sendMail).not.toHaveBeenCalled();
    });
});

describe("PUT /user/admin/collection/cancel/:id (approved by mistake)", () => {
    const cancel = (id = "file-1") => asAdmin(request(app).put(`/user/admin/collection/cancel/${id}`));
    const APPROVED = { paid: "Yes", amount: "3000", acceptedBy: "Gym Owner", start: "08-11-2026", mode: "Offline", method: "Cash", paidOn: "10-11-2026" };
    const seed = (member = {}, paymentRow = {}) => resetFakes({
        userRows: [memberRow({ fileId: "other", email: "o@example.com" }), memberRow({ ...APPROVED, ...member })],
        adminRows: [OWNER],
        paymentRows: [payment({ id: "other" }), payment({ date: "10-11-2026", ...paymentRow })],
    });

    test("returns the member to the waiting list and marks the payment, in one write", async () => {
        seed();

        const res = await cancel();

        expect(res.status).toBe(200);
        expect(store.UserData[2]).toEqual(memberRow({ amount: "3000", start: "08-11-2026", mode: "Offline" }));
        expect(savedPayments()[1].slice(7)).toEqual(["Cancelled", "Gym Owner", "10-11-2026"]);
        expect(savedPayments()[0][7]).toBe("Paid");
        expect(sheetsApi.spreadsheets.values.batchUpdate).toHaveBeenCalledTimes(1);
        expect(driveApi.files.delete).not.toHaveBeenCalled();
    });

    test("the payment leaves the report, stays away after the daily job, and counts once when approved again", async () => {
        seed();
        const total = async () => (await report("2026-11-01", "2026-11-30")).body.Data.total;
        expect(await total()).toEqual({ entries: 1, amount: 3000 });

        await cancel();
        await request(app).get("/user/cron/daily").set("Authorization", "Bearer test-cron-secret");
        expect(await total()).toEqual({ entries: 0, amount: 0 });

        await asAdmin(request(app).put("/user/admin/feesaccept/file-1"));
        expect(await total()).toEqual({ entries: 1, amount: 3000 });
        expect(store.UserData[2][11]).toBe("Yes");
    });

    test.each([
        ["a renewal", {}, { type: "Renewal" }, /renewal cannot be cancelled/],
        ["a payment older than 30 days", { paidOn: "10-10-2026" }, { date: "10-10-2026" }, /last 30 days/],
        ["a payment that is already cancelled", {}, { status: "Cancelled" }, /already cancelled/],
        ["a member who is still waiting", { paid: "No", paidOn: "" }, {}, /already cancelled/],
    ])("refuses %s and changes nothing", async (_, member, paymentRow, message) => {
        seed(member, paymentRow);

        const res = await cancel();

        expect(res.status).toBe(409);
        expect(res.body.Error).toMatch(message);
        expect(sheetsApi.spreadsheets.values.batchUpdate).not.toHaveBeenCalled();
    });

    test("refuses an unknown member", async () => {
        seed();
        expect((await cancel("missing")).status).toBe(409);
    });

    test("the report offers it only for payments it would accept", async () => {
        resetFakes({
            userRows: [memberRow(APPROVED), memberRow({ ...APPROVED, fileId: "old", paidOn: "01-09-2026" })],
            adminRows: [OWNER],
            paymentRows: [payment({ date: "10-11-2026" }), payment({ id: "old", date: "01-09-2026" }), payment({ id: "removed", date: "09-11-2026" })],
        });

        const { body } = await report("2026-01-01", "2026-12-31");

        expect(body.Data.payments.map(({ memberId, canCancel }) => [memberId, canCancel])).toEqual([["file-1", true], ["removed", false], ["old", false]]);
    });
});

describe("the daily job and the Payments tab", () => {
    const cron = () => request(app).get("/user/cron/daily").set("Authorization", "Bearer test-cron-secret");
    const MEMBERS = [
        memberRow({ fileId: "a", paid: "Yes", amount: "2000", start: "3-12-2025", end: "03-12-2026", acceptedBy: "Old Admin" }),
        memberRow({ fileId: "b", paid: "Yes", amount: "3000", start: "24-10-2026", paidOn: "09-11-2026", method: "UPI" }),
        memberRow({ fileId: "c", paid: "No", amount: "3000", start: "09-11-2026" }),
        [],
    ];

    test("fills an empty tab once: start date and Cash for payments saved before those were stored", async () => {
        resetFakes({ userRows: MEMBERS });

        const first = await cron();
        const second = await cron();

        expect(first.body.Data.payments).toEqual({ added: 2, failed: 0 });
        expect(second.body.Data.payments).toEqual({ added: 0, failed: 0 });
        expect(savedPayments()).toEqual([
            ["03-12-2025", "rahul sharma", "New", 2000, "Cash", "Old Admin", "a", "Paid", "", ""],
            ["09-11-2026", "rahul sharma", "New", 3000, "UPI", "", "b", "Paid", "", ""],
        ]);
    });

    test("repairs a renewal whose payment was lost", async () => {
        resetFakes({
            userRows: [memberRow({ paid: "Yes", amount: "3000", start: "12-11-2026", end: "12-11-2027", paidOn: "09-11-2026", method: "Cash" })],
            paymentRows: [payment({ date: "12-11-2025", amount: 2000 })],
        });

        await cron();

        expect(savedPayments()[1].slice(0, 5)).toEqual(["09-11-2026", "rahul sharma", "Renewal", 3000, "Cash"]);
    });

    test("does not bring back a payment that was cancelled by hand", async () => {
        resetFakes({ userRows: [memberRow({ paid: "Yes", amount: "3000", paidOn: "09-11-2026" })], paymentRows: [payment({ date: "09-11-2026", status: "cancelled" })] });

        expect((await cron()).body.Data.payments.added).toBe(0);
    });

    test("records an ended member before removing them", async () => {
        resetFakes({ userRows: [memberRow({ paid: "Yes", amount: "2000", start: "01-11-2025", end: "01-11-2026" })] });

        const res = await cron();

        expect(res.body.Data.purge.removed).toBe(1);
        expect(store.UserData[1]).toEqual([]);
        expect(savedPayments()).toHaveLength(1);
    });

    test("removes no approved member when the tab cannot be written, but still clears unpaid applications", async () => {
        const ended = memberRow({ fileId: "ended", paid: "Yes", amount: "2000", start: "01-11-2025", end: "01-11-2026" });
        resetFakes({ userRows: [ended, memberRow({ fileId: "unpaid", start: "01-11-2026" })] });
        failOnPayments("append");

        const res = await cron();

        expect(res.status).toBe(500);
        expect(store.UserData[1]).toEqual(ended);
        expect(store.UserData[2]).toEqual([]);
    });
});
