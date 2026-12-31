const request = require("supertest");
const { store, resetFakes, sheetsApi, driveApi } = require("./helpers/fakes");
const { buildApp, memberRow, freezeClock } = require("./helpers/testUtils");
const { verifyPaymentToken } = require("../services/payment");

const app = buildApp();
const EMAIL_TAKEN = { success: false, Field: "email", Error: "This email is already registered. Please contact the gym to change your details." };
const PHOTO = Buffer.from("fake-jpeg-bytes");

function submitSignup(fields = {}, { withPhoto = true } = {}) {
    const body = {
        fName: "Rahul Sharma",
        email: "  Rahul@Example.com ",
        mobileNo: "9000000001",
        address: "Apna Boys Hostel",
        dOB: "01-01-2000",
        age: "26",
        bloodGroup: "O+",
        workoutTime: "Morning",
        paymentMode: "Offline",
        ...fields,
    };
    let req = request(app).post("/user/signup");
    Object.entries(body).forEach(([key, value]) => {
        req = req.field(key, value);
    });
    if (withPhoto) {
        req = req.attach("uPhoto", PHOTO, { filename: "photo.jpg", contentType: "image/jpeg" });
    }
    return req;
}

beforeEach(() => {
    freezeClock("2026-11-10T10:00:00Z");
    resetFakes();
});

afterEach(() => jest.useRealTimers());

describe("POST /user/signup", () => {
    test("appends a new member row with normalised values and a one-year validity", async () => {
        const res = await submitSignup();

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(sheetsApi.spreadsheets.values.append).toHaveBeenCalledTimes(1);
        expect(store.UserData[1]).toEqual(["rahul sharma", "rahul@example.com", "9000000001", "Apna Boys Hostel", "new-photo-id", "10-11-2026", "10-11-2027", "01-01-2000", "26", "O+", "Morning", "No", 3000, "", "No", "No", "Offline", "", "", ""]);
    });

    test("uploads the photo to the configured Drive folder, named after the email", async () => {
        await submitSignup();

        const call = driveApi.files.create.mock.calls[0][0];
        expect(call.resource).toEqual({ name: "rahul@example.com.jpg", parents: ["test-photo-folder"] });
        expect(call.media.mimeType).toBe("image/jpeg");
    });

    test("reuses the first cleared row instead of appending", async () => {
        resetFakes({ userRows: [memberRow({ email: "a@example.com", fileId: "a" }), [], memberRow({ email: "b@example.com", fileId: "b" })] });

        const res = await submitSignup();

        expect(res.status).toBe(200);
        expect(sheetsApi.spreadsheets.values.append).not.toHaveBeenCalled();
        expect(sheetsApi.spreadsheets.values.update.mock.calls[0][0].range).toBe("UserData!A3");
        expect(store.UserData[2][1]).toBe("rahul@example.com");
        expect(store.UserData[1][1]).toBe("a@example.com");
        expect(store.UserData[3][1]).toBe("b@example.com");
    });

    const expectNothingSaved = () => {
        expect(driveApi.files.create).not.toHaveBeenCalled();
        expect(sheetsApi.spreadsheets.values.append).not.toHaveBeenCalled();
        expect(sheetsApi.spreadsheets.values.update).not.toHaveBeenCalled();
        expect(driveApi.files.delete).not.toHaveBeenCalled();
    };

    test.each(["Dongri, Mumbai", "Dadar West, Mumbai"])("accepts an address outside the campus and stores 6000: %s", async (address) => {
        const res = await submitSignup({ address });

        expect(res.status).toBe(200);
        expect(store.UserData[1][12]).toBe(6000);
    });

    test("online signup returns a payment token for the saved row, offline does not", async () => {
        const online = await submitSignup({ paymentMode: "Online" });
        expect(online.body.Data.paymentMode).toBe("Online");
        expect(verifyPaymentToken(online.body.Data.paymentToken)).toBe("new-photo-id");
        expect(store.UserData[1][16]).toBe("Online");

        const offline = await submitSignup({ email: "second@example.com" });
        expect(offline.body.Data).toEqual({ paymentMode: "Offline" });
    });

    test.each(["", "   "])("an empty address (\"%s\") is returned as an address error before anything is saved", async (address) => {
        const res = await submitSignup({ address });

        expect(res.status).toBe(400);
        expect(res.body).toEqual({ success: false, Field: "address", Error: "Please enter your current address." });
        expectNothingSaved();
    });

    test("an email already in the sheet is refused, ignoring case, and the member is untouched", async () => {
        const existing = memberRow({ email: "Rahul@example.com", mobile: "9111111111", fileId: "old-photo", paid: "Yes", amount: "3000" });
        resetFakes({ userRows: [existing] });

        const res = await submitSignup({ email: "RAHUL@example.com" });

        expect(res.status).toBe(409);
        expect(res.body).toEqual(EMAIL_TAKEN);
        expect(store.UserData[1]).toEqual(existing);
        expectNothingSaved();
    });

    describe("retrying an online signup whose first answer was lost", () => {
        const pending = (overrides) => memberRow({ fileId: "first-photo", address: "Apna Boys Hostel", amount: "3000", mode: "Online", ...overrides });

        test("returns a payment link for the saved application and saves nothing new", async () => {
            const saved = pending();
            resetFakes({ userRows: [saved] });

            const res = await submitSignup({ paymentMode: "Online" });

            expect(res.status).toBe(200);
            expect(res.body.Data.paymentMode).toBe("Online");
            expect(verifyPaymentToken(res.body.Data.paymentToken)).toBe("first-photo");
            expect(store.UserData[1]).toEqual(saved);
            expectNothingSaved();
        });

        test("still counts as the same address when only case, spacing or punctuation differ", async () => {
            resetFakes({ userRows: [pending()] });

            const res = await submitSignup({ paymentMode: "Online", address: " apna boys  hostel. " });

            expect(res.status).toBe(200);
            expect(verifyPaymentToken(res.body.Data.paymentToken)).toBe("first-photo");
        });

        test.each([
            ["the address differs", {}, { address: "Nallasopara West, Mumbai" }],
            ["the mobile number differs", { mobile: "9111111111" }, {}],
            ["the member is approved but the mobile number differs", { paid: "Yes", mobile: "9111111111" }, {}],
            ["the saved application is offline", { mode: "Offline" }, {}],
            ["the retry chooses offline", {}, { paymentMode: "Offline" }],
        ])("says the email is already registered when %s", async (_label, row, fields) => {
            resetFakes({ userRows: [pending(row)] });

            const res = await submitSignup({ paymentMode: "Online", ...fields });

            expect(res.status).toBe(409);
            expect(res.body).toEqual(EMAIL_TAKEN);
            expectNothingSaved();
        });

        test("two submits at once share one application and leave no extra photo", async () => {
            driveApi.files.create.mockImplementation(async () => {
                store.UserData.push(pending());
                return { data: { id: "new-photo-id" } };
            });

            const res = await submitSignup({ paymentMode: "Online" });

            expect(verifyPaymentToken(res.body.Data.paymentToken)).toBe("first-photo");
            expect(store.UserData).toHaveLength(2);
            expect(driveApi.files.delete).toHaveBeenCalledWith({ fileId: "new-photo-id" });
        });
    });

    test("a duplicate that lands during the photo upload is refused and its photo removed", async () => {
        driveApi.files.create.mockImplementation(async () => {
            store.UserData.push(memberRow({ email: "rahul@example.com", fileId: "first" }));
            return { data: { id: "new-photo-id" } };
        });

        const res = await submitSignup();

        expect(res.status).toBe(409);
        expect(sheetsApi.spreadsheets.values.append).not.toHaveBeenCalled();
        expect(driveApi.files.delete).toHaveBeenCalledWith({ fileId: "new-photo-id" });
    });

    test.each([
        ["email", { email: "" }],
        ["email", { email: "not-an-email" }],
        ["fName", { fName: "  " }],
        ["mobileNo", { mobileNo: "123" }],
        ["paymentMode", { paymentMode: "Card" }],
    ])("rejects an invalid %s", async (field, fields) => {
        const res = await submitSignup(fields);

        expect(res.status).toBe(400);
        expect(res.body.Field).toBe(field);
        expectNothingSaved();
    });

    test("online signup is refused up front when the UPI ID is not configured", async () => {
        const original = process.env.GYM_UPI_ID;
        delete process.env.GYM_UPI_ID;
        try {
            const res = await submitSignup({ paymentMode: "Online" });

            expect(res.status).toBe(500);
            expectNothingSaved();
        } finally {
            process.env.GYM_UPI_ID = original;
        }
    });

    test("returns 500 and writes nothing when the upload fails", async () => {
        driveApi.files.create.mockRejectedValue(new Error("upload failed"));

        const res = await submitSignup();

        expect(res.status).toBe(500);
        expect(sheetsApi.spreadsheets.values.append).not.toHaveBeenCalled();
    });

    test("removes the freshly uploaded photo when the sheet write fails", async () => {
        sheetsApi.spreadsheets.values.append.mockRejectedValue(new Error("sheet write failed"));

        const res = await submitSignup();

        expect(res.status).toBe(500);
        expect(driveApi.files.delete).toHaveBeenCalledWith({ fileId: "new-photo-id" });
    });

    test("a request without a photo is rejected and writes nothing", async () => {
        const res = await submitSignup({}, { withPhoto: false });

        expect(res.status).toBe(400);
        expect(res.body.Field).toBe("uPhoto");
        expectNothingSaved();
    });

    test("a photo that is not a JPEG is rejected with a JSON error", async () => {
        const res = await submitSignup({}, { withPhoto: false }).attach("uPhoto", PHOTO, { filename: "a.png", contentType: "image/png" });

        expect(res.status).toBe(400);
        expect(res.body.Field).toBe("uPhoto");
        expectNothingSaved();
    });

    test("uses the IST date even when UTC is still the previous day", async () => {
        // 19:00 UTC on 9 Nov is 00:30 IST on 10 Nov
        freezeClock("2026-11-09T19:00:00Z");

        await submitSignup();

        expect(store.UserData[1][5]).toBe("10-11-2026");
    });

    test("a 29-Feb start rolls the end date forward to 01-Mar", async () => {
        freezeClock("2028-02-29T06:00:00Z");

        await submitSignup();

        expect(store.UserData[1][5]).toBe("29-02-2028");
        expect(store.UserData[1][6]).toBe("01-03-2029");
    });
});
