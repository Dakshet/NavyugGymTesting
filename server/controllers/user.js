require('dotenv').config()
const stream = require('stream');

const jwt = require("jsonwebtoken")
const JWT_SECURE = process.env.JWT_SECURE;
const { google } = require("googleapis");
const nodemailer = require("nodemailer")
const { jsPDF } = require("jspdf");     // Import the jsPDF library
require("jspdf-autotable"); // Import jsPDF autoTable plugin
const TOKEN_EXPIRATION = "45m";     // Token will expire in 1 hour (use other formats like '2d', '10m', '365d' as needed
const bcrypt = require("bcryptjs")
const { getMembershipFee, CAMPUS_FEE, NEARBY_FEE } = require("../services/addressPricing");
const { assertPaymentConfigured, createPaymentToken, verifyPaymentToken, buildPaymentDetails } = require("../services/payment");
const { PAYMENT_TYPE, buildPaymentRow, findMissingPayments, fetchPayments, appendPayments } = require("../services/paymentRecords");
const { getRenewal } = require("../services/renewal");
const { getIstDateParts, formatSheetDate, parseSheetDate, todayIst, addDays } = require("../services/sheetDates");
const { COL, LAST_COLUMN, PAYMENT_MODE, PAYMENT_METHOD } = require("../services/userColumns");


// Keys 
const private_key = process.env.PRIVATE_KEY
const client_email = process.env.CLIENT_EMAIL
const spreadsheetId = process.env.SPREADSHEETID
const PHOTO_FOLDER_ID = process.env.DRIVE_PHOTO_FOLDER_ID

// Shown to members in the emails; left out of the text when it is not set
const GYM_EMAIL = process.env.GYM_EMAIL


// Get Auth Here
async function getAuth() {
    try {

        const auth = new google.auth.GoogleAuth({
            credentials: {
                client_email: client_email,
                private_key: private_key
            },
            scopes: ["https://www.googleapis.com/auth/spreadsheets",
                "https://www.googleapis.com/auth/drive"
            ]
        })

        return auth;

    } catch (error) {
        console.log("Get Auth", error.message)
    }

}


// Access google sheet
async function accessGoogleSheet() {
    try {
        const auth = await getAuth(); // Implement your authentication logic here
        const client = await auth.getClient();

        const sheets = google.sheets({ version: "v4", auth: client });

        return sheets;

    } catch (error) {
        console.error("Error accessing Google Sheet:", error.message);
        // Handle errors appropriately (e.g., throw an exception)
    }
}


// Access Google Drive Using Buffer Storage
async function uploadToGoogleDrive(fileBuffer, mimeType, fileName) {
    if (!PHOTO_FOLDER_ID) {
        throw new Error("DRIVE_PHOTO_FOLDER_ID is not set");
    }

    const auth = await getAuth();

    // Obtain an authenticated client
    const drive = google.drive({ version: "v3", auth })

    const bufferStream = new stream.PassThrough();
    bufferStream.end(fileBuffer);

    const response = await drive.files.create({
        resource: {
            name: fileName,
            parents: [PHOTO_FOLDER_ID]
        },
        media: {
            mimeType: mimeType,
            body: bufferStream
        },
        fields: 'id, webViewLink'
    });

    return response.data;
}


// Method
async function createPdf(fullName, fullInfo, amount, userName, paymentMethod) {
    // Create a new instance of jsPDF
    const doc = new jsPDF();

    // Current Date
    // Add Date
    // const currentDate = new Date();

    // // Get individual components:
    // const year = currentDate.getFullYear();
    // const month = currentDate.getMonth() + 1; // Months are 0-indexed
    // const day = currentDate.getDate();

    // // Format the date:
    // const formattedDate
    //     = `${day.toString().padStart(2, '0')}-${month.toString().padStart(2, '0')}-${year}`;


    // Add Date according to Indian Standard Time
    const currentDate = new Date();

    // Format the date to Indian Standard Time
    const options = { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric' };
    const formattedDate = new Intl.DateTimeFormat('en-IN', options).format(currentDate);

    // console.log(formattedDate); // Outputs the date in DD-MM-YYYY format as per IST


    // Add since
    doc.setFontSize(8);
    doc.text(`(since 1954)`, 150, 20);

    // Add a title to the PDF
    doc.setFontSize(25);
    doc.setFont("helvetica", "bold");
    // doc.setTextColor(255, 0, 0); // Set text color to red (RGB format)
    doc.text("Navyug Gym Receipt", 60, 20);

    // Set font to bold

    // Reset font to normal for other text
    doc.setFont("helvetica", "normal");


    // Draw a horizontal line below the title (at Y = 25)
    doc.setLineWidth(0.5); // Optional: Set line width
    doc.line(20, 28, 190, 28); // Draw line from (20, 25) to (190, 25)


    // doc.setTextColor(0, 0, 0);   //Reset text color


    // Add Date
    doc.setFontSize(10);
    doc.text(`Date: ${formattedDate}`, 159, 37);
    // doc.text(`Thank you for registering, Dakshet!`, 20, 30);

    // Add some space
    doc.setFontSize(12);
    doc.text(`Name: ${fullName}`, 20, 43);

    doc.setFontSize(10);
    doc.text(`Email Id: ${fullInfo[1]}`, 20, 53);
    doc.text(`Phone no: +91 ${fullInfo[2]}`, 20, 63);
    doc.text(`Address: ${fullInfo[3]}`, 20, 73);

    // Add table headers
    // const headers = ['Name', 'Email', 'Amount'];
    // const rows = [
    //     [clientData.name, clientData.email, `$${clientData.amount}`]
    // ];

    // Add table headers
    const headers = ['    Sr No.', '    Workout Type', '                 Plan Validity', '   Payment Method', ' Amount'];
    const rows = [
        ["       1", "           Gym", `    ${fullInfo[5]}    To    ${fullInfo[6]}`, `              ${paymentMethod}`, `    ${amount}`],
        ["", "", "", "              Total", `    ${amount}`]
    ];


    // Add a table to the PDF
    doc.autoTable({
        head: [headers],
        body: rows,
        startY: 83,  // Position where the table starts (adjust as needed)
        theme: 'grid', // You can customize the table style here (grid, stripped, etc.)
        headStyles: { fillColor: [192, 192, 192] }, // Custom color for header cells
        bodyStyles: { textColor: [0, 0, 0] }, // Black text color for body
        margin: { top: 20, left: 20 }, // Margin for the table
        tableWidth: 166,
        // columnStyles: {
        //     0: { cellWidth: 40 }, // Set width for the first column
        //     1: { cellWidth: 40 }, // Set width for the second column
        //     2: { cellWidth: 20 }, // Set width for the third column
        // },
        gridLineColor: [0, 0, 0], // Set the grid line color to dark black (RGB: [0, 0, 0])
    });


    doc.setFontSize(10);
    doc.text(`Received by:  Navyug Gym`, 20, 118);
    doc.text(`Received Signature:  ${userName}`, 20, 128);

    // Returned as a buffer (not a shared temp file) so concurrent approvals can't overwrite each other's receipt.
    return Buffer.from(doc.output("arraybuffer"));
}


// Fetch All Data from sheet 1
async function sendMails(email, subject, text, attachments) {
    try {

        // Create reusable transporter object using the default SMTP transport
        const transporter = nodemailer.createTransport({
            service: "gmail",
            host: "smtp.gmail.com",
            port: 587,
            secure: false, // true for port 465, false for other ports
            auth: {
                user: process.env.USER,       // Sender gmail address 
                pass: process.env.APP_PASSWORD,     // App password from gmail account this process are written on the bottom of the web page.
            },
        });


        // mail with defined transport object
        const info = await transporter.sendMail({
            from: {
                name: "Navyug Gym",
                address: process.env.USER,
            }, // sender address
            // to: "bar@example.com, baz@example.com", // When we have list of receivers and here add gym mail account and our gym account.
            to: `${email}`,
            subject: subject, // Subject line
            text: text,
            attachments: attachments
        });

        console.log("Message sent: %s", info.messageId);

    } catch (error) {
        console.error("Send mail error:", error.message);
        // Callers decide how to surface the failure; swallowing it here made failed mails look sent.
        throw error;
    }
}


// Fetch All Data from sheet 1
async function fetchData() {
    try {

        const sheets = await accessGoogleSheet();


        const response = await sheets.spreadsheets.values.get({
            spreadsheetId,
            range: "UserData"
        })

        const data = await response.data.values.slice(1);

        return data;


    } catch (error) {
        console.log("Read data error", error.message);
        // return res.status(400).json({ Error: error.message });
    }
}

async function fetchAdminData() {
    try {

        const sheets = await accessGoogleSheet();


        const response = await sheets.spreadsheets.values.get({
            spreadsheetId,
            range: "AdminData"
        })

        const data = await response.data.values.slice(1);

        return data;


    } catch (error) {
        console.log("Read data error", error.message);
        // return res.status(400).json({ Error: error.message });
    }
}


// Emails are the re-registration key, so compare and store them in one canonical form
function normalizeEmail(value) {
    return String(value ?? "").trim().toLowerCase();
}

// Best-effort Drive cleanup. The sheet has already been settled by the time this runs,
// so a failure is logged rather than turned into an error for the caller.
async function deleteDrivePhoto(fileId) {
    try {
        const auth = await getAuth();
        const drive = google.drive({ version: "v3", auth });
        await drive.files.delete({ fileId });
    } catch (error) {
        console.error("Drive photo delete failed:", error.message);
    }
}

function capitalizeFullName(fullName) {
    return fullName.split(" ").map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(" ");
}

function findRowByEmail(data, email) {
    return data.findIndex((row) => row.length > 0 && normalizeEmail(row[COL.EMAIL]) === email);
}

function findRowByFileId(data, fileId) {
    return data.findIndex((row) => row.length > 0 && row[COL.FILE_ID] === fileId);
}

// Returns { Field, Error } for the first problem, or null. The address goes first because it decides the fee.
function findSignupError({ fName, mobileNo, address, paymentMode }, email, file) {
    if (!String(address ?? "").trim()) {
        return { Field: "address", Error: "Please enter your current address." };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { Field: "email", Error: "Please enter a valid email address." };
    }
    if (!String(fName ?? "").trim()) {
        return { Field: "fName", Error: "Please enter your full name." };
    }
    if (!/^\d{10}$/.test(mobileNo ?? "")) {
        return { Field: "mobileNo", Error: "Please enter a 10-digit mobile number." };
    }
    if (!Object.values(PAYMENT_MODE).includes(paymentMode)) {
        return { Field: "paymentMode", Error: "Please choose how you will pay." };
    }
    if (!file) {
        return { Field: "uPhoto", Error: "Please upload your photo." };
    }
    return null;
}

// Ignores case, spacing and punctuation, so retyping the same address still counts as the same
function isSameAddress(first, second) {
    const simplify = (address) => String(address ?? "").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();
    return simplify(first) === simplify(second);
}

// The approval is already in the sheet when this runs, so a failure is reported instead of thrown.
// The daily job adds any payment that is missing (syncPayments).
async function savePayment(sheets, payment) {
    try {
        await appendPayments(sheets, spreadsheetId, [buildPaymentRow(payment)]);
        return true;
    } catch (error) {
        console.error("Payment record could not be saved:", error.message);
        return false;
    }
}

// What the renewal popup shows a returning member, or null when the row cannot be renewed.
// Callers must check that the mobile number matches: the token lets its holder ask for the renewal.
function buildMemberRenewal(row) {
    const renewal = getRenewal(row);
    if (!renewal) return null;
    return {
        ...renewal,
        name: capitalizeFullName(row[COL.NAME]),
        token: renewal.canRenew ? createPaymentToken(row[COL.FILE_ID]) : null,
    };
}

// Answers a signup whose email is already in the sheet. Normally that is refused, but a member whose
// connection dropped after an online signup was saved gets their payment link again instead of being stuck.
// Email and mobile must both match, so knowing someone's email alone reveals nothing more. The address must
// match too: it decides the fee, and the saved application keeps the fee of its own address.
function respondToExistingEmail(res, row, { mobileNo, address, paymentMode }) {
    const isRetry = row[COL.PAID] === "No"
        && row[COL.PAYMENT_MODE] === PAYMENT_MODE.ONLINE
        && paymentMode === PAYMENT_MODE.ONLINE
        && String(row[COL.MOBILE]) === mobileNo
        && isSameAddress(row[COL.ADDRESS], address);

    if (isRetry) {
        return res.status(200).json({ success: true, Data: { paymentMode, paymentToken: createPaymentToken(row[COL.FILE_ID]) } })
    }

    const renewal = String(row[COL.MOBILE]) === mobileNo ? buildMemberRenewal(row) : null;
    if (renewal) {
        return res.status(409).json({ success: false, Field: "email", Error: "You are already a member.", Renewal: renewal })
    }
    return res.status(409).json({ success: false, Field: "email", Error: "This email is already registered. Please contact the gym to change your details." })
}

// Create New Gym Member
async function createUser(req, res) {
    let newFileId = null;
    try {
        const { fName, mobileNo, address, dOB, age, bloodGroup, workoutTime, paymentMode } = req.body;
        const email = normalizeEmail(req.body.email);
        const file = req.file;

        const signupError = findSignupError(req.body, email, file);
        if (signupError) {
            return res.status(400).json({ success: false, ...signupError })
        }

        const currentData = await fetchData();
        const existingRow = currentData[findRowByEmail(currentData, email)];
        if (existingRow) {
            return respondToExistingEmail(res, existingRow, req.body);
        }

        if (paymentMode === PAYMENT_MODE.ONLINE) {
            assertPaymentConfigured();
        }

        const driveResponse = await uploadToGoogleDrive(file.buffer, file.mimetype, `${email}.jpg`);
        newFileId = driveResponse.id;

        // The upload takes seconds, so read again: the email or the empty row may have been taken meanwhile
        const data = await fetchData();
        const newlyAddedRow = data[findRowByEmail(data, email)];
        if (newlyAddedRow) {
            await deleteDrivePhoto(newFileId);
            newFileId = null;
            return respondToExistingEmail(res, newlyAddedRow, req.body);
        }

        const { year, month, day } = getIstDateParts();
        const startDate = formatSheetDate({ year, month, day });

        // One year later; Date.UTC rolls 29-Feb forward the same way setFullYear did
        const oneYearLater = new Date(Date.UTC(year + 1, month - 1, day));
        const endDate = formatSheetDate({
            year: oneYearLater.getUTCFullYear(),
            month: oneYearLater.getUTCMonth() + 1,
            day: oneYearLater.getUTCDate(),
        });

        const sheets = await accessGoogleSheet();
        // Columns A..T. R (payment method) and S (payment date) are filled on approval, T (renewal request) by a renewal.
        const rowValues = [[
            fName.trim().toLowerCase(), email, mobileNo, address, newFileId, startDate, endDate, dOB, age, bloodGroup, workoutTime,
            "No", getMembershipFee(address), "", "No", "No", paymentMode, "", "", "",
        ]];

        const emptyIndex = data.findIndex((row) => row.length === 0);
        if (emptyIndex !== -1) {
            await sheets.spreadsheets.values.update({
                spreadsheetId,
                range: `UserData!A${emptyIndex + 2}`,
                valueInputOption: "USER_ENTERED",
                resource: { values: rowValues }
            })
        }
        else {
            await sheets.spreadsheets.values.append({
                spreadsheetId,
                range: "UserData",  //Specify the start cell
                valueInputOption: "USER_ENTERED",
                resource: { values: rowValues }
            })
        }

        const Data = { paymentMode };
        if (paymentMode === PAYMENT_MODE.ONLINE) {
            Data.paymentToken = createPaymentToken(newFileId);
        }
        return res.status(200).json({ success: true, Data })


    } catch (error) {
        console.error(error.message);
        // Upload succeeded but the sheet did not take it: drop the new photo so Drive has no orphan
        if (newFileId) {
            await deleteDrivePhoto(newFileId);
        }
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}


// Payment page data. Public: the signed token identifies the application and the amount comes from the sheet.
async function fetchPaymentDetails(req, res) {
    try {
        const fileId = verifyPaymentToken(req.params.token);
        if (!fileId) {
            return res.status(401).json({ success: false, Error: "This payment link is invalid or has expired." })
        }

        const data = await fetchData();
        const row = data[findRowByFileId(data, fileId)];
        if (!row) {
            return res.status(404).json({ success: false, Error: "This application no longer exists. Please fill the form again." })
        }

        const name = capitalizeFullName(row[COL.NAME]);
        const renewal = getRenewal(row);
        if (row[COL.PAID] === "Yes" && !renewal?.isRequested) {
            return res.status(200).json({ success: true, Data: { status: "accepted", name } })
        }

        const amount = renewal ? renewal.amount : Number(row[COL.AMOUNT]);
        if (!(amount > 0)) {
            throw new Error("Stored amount is missing or invalid");
        }

        const details = await buildPaymentDetails(amount, name, Boolean(renewal));
        return res.status(200).json({ success: true, Data: { status: "pending", name, ...details } })

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}



// The renewal popup asks this as soon as the email and mobile are typed. Public, so it answers only
// when both belong to the same approved member; every other case looks the same as "not a member".
async function checkRenewal(req, res) {
    try {
        const email = normalizeEmail(req.body.email);
        const mobileNo = String(req.body.mobileNo ?? "");

        const data = await fetchData();
        const row = data[findRowByEmail(data, email)];
        const isSameMember = row !== undefined && String(row[COL.MOBILE]) === mobileNo;

        return res.status(200).json({ success: true, Data: { renewal: isSameMember ? buildMemberRenewal(row) : null } })

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}


// The member asks to renew. Only the request date (T) and the payment choice (Q) are saved here:
// the membership dates change when the admin approves.
async function requestRenewal(req, res) {
    try {
        const { token, paymentMode } = req.body;

        const fileId = verifyPaymentToken(token);
        if (!fileId) {
            return res.status(401).json({ success: false, Error: "This renewal has expired. Please enter your details again." })
        }
        if (!Object.values(PAYMENT_MODE).includes(paymentMode)) {
            return res.status(400).json({ success: false, Error: "Please choose how you will pay." })
        }
        if (paymentMode === PAYMENT_MODE.ONLINE) {
            assertPaymentConfigured();
        }

        const data = await fetchData();
        const rowIndex = findRowByFileId(data, fileId);
        if (rowIndex === -1) {
            return res.status(404).json({ success: false, Error: "This membership no longer exists. Please fill the form again." })
        }

        const renewal = getRenewal(data[rowIndex]);
        if (!renewal?.canRenew) {
            return res.status(409).json({ success: false, Error: "This membership cannot be renewed yet." })
        }

        const sheetRow = rowIndex + 2;
        // A second request keeps the first date, because that date decides the new start
        const requestDate = renewal.requestedOn ?? formatSheetDate(getIstDateParts());
        const sheets = await accessGoogleSheet();
        await sheets.spreadsheets.values.batchUpdate({
            spreadsheetId,
            resource: {
                valueInputOption: "USER_ENTERED",
                data: [
                    { range: `UserData!Q${sheetRow}`, values: [[paymentMode]] },
                    { range: `UserData!${LAST_COLUMN}${sheetRow}`, values: [[requestDate]] },
                ],
            },
        });

        return res.status(200).json({ success: true, Data: { paymentMode, paymentToken: createPaymentToken(fileId) } })

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}


// Renewal details for the admin's member popup, with the QR for someone paying at the gym
async function fetchRenewal(req, res) {
    try {
        const data = await fetchData();
        const row = data[findRowByFileId(data, req.params.id)];
        const renewal = row ? getRenewal(row) : null;
        if (!renewal) {
            return res.status(404).json({ success: false, Error: "Member not found!" })
        }

        const qrCode = renewal.canRenew
            ? (await buildPaymentDetails(renewal.amount, capitalizeFullName(row[COL.NAME]), true)).qrCode
            : null;
        return res.status(200).json({ success: true, Data: { ...renewal, qrCode } })

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}


// The admin has received the money: move the dates on by a year and send the receipt.
async function renewMembership(req, res) {
    try {
        const { paymentMethod, endDate } = req.body;

        // 422, because the frontend treats 400 on an admin route as an expired login
        if (!Object.values(PAYMENT_METHOD).includes(paymentMethod)) {
            return res.status(422).json({ success: false, Error: "Please choose UPI or Cash." })
        }

        const adminData = await fetchAdminData();
        const userName = adminData.find((row) => row[2] === req.user.id)?.[0];

        const data = await fetchData();
        const rowIndex = findRowByFileId(data, req.params.id);
        const row = data[rowIndex];
        const renewal = row ? getRenewal(row) : null;
        if (!renewal) {
            return res.status(404).json({ success: false, Error: "Member not found!" })
        }
        // The end date the admin was looking at. A different one means somebody has already renewed this member.
        if (renewal.endDate !== endDate) {
            return res.status(409).json({ success: false, Error: `This member is already renewed till ${renewal.endDate}.` })
        }
        if (!renewal.canRenew) {
            return res.status(409).json({ success: false, Error: `This member can renew from ${renewal.opensOn}.` })
        }

        const { newStart, newEnd, amount } = renewal;
        const paymentMode = paymentMethod === PAYMENT_METHOD.UPI ? PAYMENT_MODE.ONLINE : PAYMENT_MODE.OFFLINE;
        const paymentDate = formatSheetDate(getIstDateParts());
        const sheetRow = rowIndex + 2;
        const sheets = await accessGoogleSheet();

        // The renewal overwrites the previous payment, so it must be in the Payments tab first
        try {
            const payments = await fetchPayments(sheets, spreadsheetId);
            await appendPayments(sheets, spreadsheetId, findMissingPayments([row], payments));
        } catch (error) {
            console.error("Previous payment could not be saved:", error.message);
            return res.status(500).json({ success: false, Error: "The payment records could not be saved, so nothing was changed. Please try again." })
        }

        // One request for both ranges, so a member can never be half renewed.
        // M..T: O and P go back to "No" so next year's reminders are sent, and T is emptied.
        await sheets.spreadsheets.values.batchUpdate({
            spreadsheetId,
            resource: {
                valueInputOption: "USER_ENTERED",
                data: [
                    { range: `UserData!F${sheetRow}`, values: [[newStart, newEnd]] },
                    { range: `UserData!M${sheetRow}`, values: [[amount, userName, "No", "No", paymentMode, paymentMethod, paymentDate, ""]] },
                ],
            },
        });

        const renewedRow = [
            ...row.slice(0, COL.START_DATE), newStart, newEnd, ...row.slice(COL.END_DATE + 1, COL.AMOUNT),
            String(amount), userName, "No", "No", paymentMode, paymentMethod, paymentDate,
        ];

        const isPaymentSaved = await savePayment(sheets, {
            date: paymentDate, name: row[COL.NAME], type: PAYMENT_TYPE.RENEWAL, amount,
            method: paymentMethod, approvedBy: userName, memberId: row[COL.FILE_ID],
        });

        let isReceiptSent = true;
        try {
            const fullName = capitalizeFullName(row[COL.NAME]);
            const content = await createPdf(fullName, renewedRow, amount, userName, paymentMethod);
            const { subject, text } = buildRenewedMail(fullName.split(" ")[0], newStart, newEnd);
            await sendMails(row[COL.EMAIL], subject, text, [{ filename: "gym-renewal-receipt.pdf", content, contentType: "application/pdf" }]);
        } catch (error) {
            // The renewal is already saved in the sheet; tell the admin the receipt did not go out
            console.error("Renewal receipt failed:", error.message);
            isReceiptSent = false;
        }

        return res.status(200).json({ success: true, Data: { member: renewedRow, newEnd, isReceiptSent, isPaymentSaved } })

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}


// "Not paid": forgets the request. The member and the membership dates stay as they are.
async function cancelRenewalRequest(req, res) {
    try {
        const data = await fetchData();
        const rowIndex = findRowByFileId(data, req.params.id);
        if (rowIndex === -1 || !getRenewal(data[rowIndex])?.isRequested) {
            return res.status(404).json({ success: false, Error: "This renewal request no longer exists." })
        }

        const sheets = await accessGoogleSheet();
        await sheets.spreadsheets.values.update({
            spreadsheetId,
            range: `UserData!${LAST_COLUMN}${rowIndex + 2}`,
            valueInputOption: "USER_ENTERED",
            resource: { values: [[""]] }
        });

        return res.status(200).json({ success: true, Data: "Renewal request removed." })

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}



async function loginAdmin(req, res) {
    try {
        //Destructure the user
        const { mobileNo, password } = req.body;


        // Fetch Data
        let data = await fetchAdminData();
        let isMobileNoVerify = false;
        let isPasswordVerify = false;
        let index;

        //Validate the User
        for (let i = 0; i < data.length; i++) {

            if (data[i][2] === mobileNo) {
                isMobileNoVerify = true;
                index = i;
                break;
            }
        }


        if (isMobileNoVerify) {

            // if (data[index][3] === password) {
            //     isPasswordVerify = true;
            // }
            isPasswordVerify = await bcrypt.compare(password, data[index][7])
        }
        else {
            isMobileNoVerify = false;
            return res.status(400).json({ success: false, Error: "User not found!" })
        }


        if (isPasswordVerify) {

            //Create payload
            const payload = {
                user: {
                    id: mobileNo
                }
            }

            //Create a token
            const token = jwt.sign(payload, JWT_SECURE, { expiresIn: TOKEN_EXPIRATION });

            //Final
            return res.status(201).json({ success: true, token })
        }
        else {
            isPasswordVerify = false;
            return res.status(400).json({ success: false, Error: "Passwords doesn't match!" })
        }


    } catch (error) {
        console.log(error.message);
        return res.status(500).json({ Error: "Internal Serval Error Occured!" })
    }
}


// Applications and renewals that wait for the admin
async function fetchFeesPendingData(req, res) {
    try {
        const data = await fetchData();

        // Renewals first: they are few, and their old start dates would sort them to the bottom
        const renewals = data.filter((row) => getRenewal(row)?.isRequested);
        const applications = sortByStartDateDesc(data.filter((row) => row[COL.PAID] === "No"));

        return res.status(200).json({ success: true, Data: [...renewals, ...applications] })

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}



// Search User
async function searchUser(req, res) {
    try {

        const name = req.query.name;  //It is also accept name, surname and mobile number

        let fullName = name.toLowerCase();
        let dataArray = [];
        let data = await fetchData();


        for (let j = 0; j < data.length; j++) {

            if (data[j].length !== 0) {
                let firstName = data[j][0].split(" ");
                if (firstName[0] === fullName || firstName[1] === fullName || data[j][2] === fullName) {
                    dataArray.push(data[j]);
                }
            }
        }

        if (dataArray.length !== 0) {
            return res.status(200).json({ success: true, Data: dataArray })
        }
        else {
            return res.status(200).json({ success: true, Data: "User is not found!" })

        }

    } catch (error) {
        console.log(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}


const REMINDER_DAYS_BEFORE_EXPIRY = 5;
const PURGE_GRACE_DAYS = 5;
const UNPAID_KEEP_DAYS = 7;
const COL_FLAG_FIVE_DAY = "O";
const COL_FLAG_EXPIRY_DAY = "P";

// Newest start date first
function sortByStartDateDesc(rows) {
    return rows.sort((a, b) => {
        const dateA = new Date(a[5].split('-').reverse().join('-'));
        const dateB = new Date(b[5].split('-').reverse().join('-'));
        return dateB - dateA;
    });
}

function capitalizeFirstName(fullName) {
    const first = fullName.split(" ")[0];
    return first.charAt(0).toUpperCase() + first.slice(1);
}

const CONTACT_LINES = `If you have any questions, please ${GYM_EMAIL ? `email us at ${GYM_EMAIL} or ` : ""}contact our team directly:
                        - Mahesh Wagh: +91 8291616435
                        - Suresh Tambe: +91 9870216612
                        - Santosh Mahaprolkar: +91 9969087553`;

const HOW_TO_RENEW = `How to Renew Your Membership:
    - Online: Open www.navyuggym.in and enter the same email and mobile number you joined with. Your renewal opens there, with the new dates and the fee. You do not need to fill the full form again.
    - At the gym: Visit the front desk and our team will renew it for you.

${CONTACT_LINES}`;

function buildReminderMail(mailType, firstName, date) {
    if (mailType === "beforeFiveDays") {
        return {
            subject: `Reminder: Your Subscription Will Expire in 5 Days`,
            text: `
Dear ${firstName},

We hope this message finds you well! This is a friendly reminder that your subscription with Navyug Gym will expire in 5 days, on ${date}.

We encourage you to renew your membership to continue enjoying our facilities, and the support of our dedicated team to help you reach your fitness goals.

${HOW_TO_RENEW}

We appreciate your commitment to fitness and look forward to supporting you on your journey at Navyug Gym. Don’t hesitate to reach out if you have any questions or need assistance.

Thank you for being a valued member of our gym family!

Warm regards,
The Navyug Gym Team
            `
        };
    }

    return {
        subject: `Important: Your Navyug Gym Subscription Ends Today`,
        text: `
Dear ${firstName},

We hope you're doing well! We wanted to remind you that your subscription with Navyug Gym is set to expire today, ${date}.

To continue enjoying uninterrupted access to our facilities, and support, we encourage you to renew your membership as soon as possible.

${HOW_TO_RENEW}

We appreciate your commitment to fitness and look forward to supporting you on your journey at Navyug Gym. Don’t hesitate to reach out if you have any questions or need assistance.

Thank you for being a valued member of our gym family!

Warm regards,
The Navyug Gym Team
                `
    };
}


function buildRenewedMail(firstName, startDate, endDate) {
    return {
        subject: "Your Navyug Gym Membership is Renewed",
        text: `
Dear ${firstName},

Thank you for staying with us. Your Navyug Gym membership is renewed from ${startDate} to ${endDate}.

Your receipt is attached to this email.

${CONTACT_LINES}

Best regards,
Navyug Gym Team
        `
    };
}


// Members inside the reminder window (5 days before expiry .. expiry day). Read-only.
async function feesDeadlineData(req, res) {
    try {
        const data = await fetchData();
        const currentDate = todayIst();

        const deadlineUserData = data.filter((row) => {
            if (row.length === 0) return false;
            const endDate = parseSheetDate(row[6]);
            if (!endDate) return false;
            const windowStart = addDays(endDate, -REMINDER_DAYS_BEFORE_EXPIRY);
            return windowStart.getTime() <= currentDate.getTime() && currentDate.getTime() <= endDate.getTime();
        });

        return res.status(200).json({ success: true, Data: sortByStartDateDesc(deadlineUserData) })

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}


// Expired members still inside the grace period. Read-only; removal is done by purgeOldRows.
async function feesSubscriptionEndData(req, res) {
    try {
        const data = await fetchData();
        const currentDate = todayIst();

        const expiredUserData = data.filter((row) => {
            if (row.length === 0) return false;
            const endDate = parseSheetDate(row[6]);
            if (!endDate) return false;
            const graceEnd = addDays(endDate, PURGE_GRACE_DAYS);
            return endDate.getTime() < currentDate.getTime() && currentDate.getTime() <= graceEnd.getTime();
        });

        return res.status(200).json({ success: true, Data: sortByStartDateDesc(expiredUserData) })

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}


// Sends the 5-day and expiry-day reminders. The flag is written only after the mail is accepted,
// so a failed mail is retried on the next run and a sent mail is never repeated.
async function sendExpiryReminders() {
    const data = await fetchData();
    const sheets = await accessGoogleSheet();
    const currentDate = todayIst();
    const result = { sent: 0, failed: 0 };

    for (let item = 0; item < data.length; item++) {
        const row = data[item];
        if (row.length === 0 || row[COL.PAID] !== "Yes") continue;
        // Already asked to renew: only the admin's approval is missing
        if (getRenewal(row, currentDate)?.isRequested) continue;

        const endDate = parseSheetDate(row[6]);
        if (!endDate) {
            console.error(`Sheet row ${item + 2} has an unreadable end date; no reminder sent`);
            continue;
        }
        const fiveDayDate = addDays(endDate, -REMINDER_DAYS_BEFORE_EXPIRY);

        let mailType;
        let flagColumn;
        if (fiveDayDate.getTime() === currentDate.getTime() && row[14] === "No") {
            mailType = "beforeFiveDays";
            flagColumn = COL_FLAG_FIVE_DAY;
        }
        else if (endDate.getTime() === currentDate.getTime() && row[15] === "No") {
            mailType = "endSubscription";
            flagColumn = COL_FLAG_EXPIRY_DAY;
        }
        else {
            continue;
        }

        try {
            const { subject, text } = buildReminderMail(mailType, capitalizeFirstName(row[0]), row[6]);
            await sendMails(row[1], subject, text);
            await sheets.spreadsheets.values.update({
                spreadsheetId,
                range: `UserData!${flagColumn}${item + 2}`,
                valueInputOption: "USER_ENTERED",
                resource: { values: [["Yes"]] }
            });
            result.sent++;
        } catch (error) {
            result.failed++;
            console.error(`Reminder (${mailType}) failed for sheet row ${item + 2}:`, error.message);
        }
    }

    return result;
}


// Why this row should be removed today, or null to keep it. An unreadable date always keeps the row.
function getPurgeReason(row, currentDate) {
    if (row.length === 0) return null;

    const isOlderThan = (value, days) => {
        const date = parseSheetDate(value);
        return date !== null && addDays(date, days).getTime() < currentDate.getTime();
    };

    if (row[COL.PAID] === "No" && isOlderThan(row[COL.START_DATE], UNPAID_KEEP_DAYS)) {
        return `unpaid since ${row[COL.START_DATE]}`;
    }
    // Someone who has asked to renew may have paid already
    if (getRenewal(row, currentDate)?.isRequested) return null;
    if (isOlderThan(row[COL.END_DATE], PURGE_GRACE_DAYS)) {
        return `membership expired on ${row[COL.END_DATE]}`;
    }
    return null;
}

// Clears rows (and deletes photos) for unpaid applications and long-expired members.
// keepPaid leaves every approved member alone, for a day when their payments could not be recorded.
async function purgeOldRows({ keepPaid }) {
    const data = await fetchData();
    const sheets = await accessGoogleSheet();
    const auth = await getAuth();
    const drive = google.drive({ version: "v3", auth })
    const currentDate = todayIst();
    const result = { removed: 0, failed: 0 };

    for (let item = 0; item < data.length; item++) {
        if (!getPurgeReason(data[item], currentDate)) continue;
        if (keepPaid && data[item][COL.PAID] === "Yes") continue;

        const fileId = data[item][COL.FILE_ID];
        const range = `UserData!A${item + 2}:${LAST_COLUMN}${item + 2}`;

        try {
            // An admin may have approved or replaced this row since the list was read
            const latest = await sheets.spreadsheets.values.get({ spreadsheetId, range });
            const row = latest.data.values?.[0] ?? [];
            const reason = getPurgeReason(row, currentDate);
            if (!reason || row[COL.FILE_ID] !== fileId) continue;

            try {
                await drive.files.delete({ fileId });
            } catch (error) {
                // Already gone from Drive is fine; anything else keeps the row so the next run retries
                if (Number(error.code) !== 404) throw error;
            }
            await sheets.spreadsheets.values.clear({ spreadsheetId, range });
            result.removed++;
            console.log(`Automatic cleanup: removed sheet row ${item + 2} (${row[COL.NAME]}), ${reason}`);
        } catch (error) {
            result.failed++;
            console.error(`Purge failed for sheet row ${item + 2}:`, error.message);
        }
    }

    return result;
}


// Adds every approved payment that is missing from the Payments tab. It fills the tab the first time it
// runs, and later repairs a payment that could not be saved at approval. Running it again adds nothing.
async function syncPayments() {
    try {
        const sheets = await accessGoogleSheet();
        const members = await fetchData();
        const missing = findMissingPayments(members, await fetchPayments(sheets, spreadsheetId));
        await appendPayments(sheets, spreadsheetId, missing);
        return { added: missing.length, failed: 0 };
    } catch (error) {
        console.error("Payments could not be synced:", error.message);
        return { added: 0, failed: 1 };
    }
}


// Scheduled entry point (Vercel cron, see vercel.json). Replaces the mail/delete side effects
// that used to run whenever an admin opened the expiry pages.
async function runDailyMaintenance(req, res) {
    try {
        const reminders = await sendExpiryReminders();
        // Before the cleanup, which deletes the only other copy of a past payment
        const payments = await syncPayments();
        const purge = await purgeOldRows({ keepPaid: payments.failed > 0 });
        const hasFailures = reminders.failed > 0 || payments.failed > 0 || purge.failed > 0;

        return res.status(hasFailures ? 500 : 200).json({ success: !hasFailures, Data: { reminders, payments, purge } })

    } catch (error) {
        console.error(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}


// Add method to accept payment and then corresponding admin name will be added there.
async function acceptFeesPayment(req, res) {
    try {

        const userId = req.user.id;
        const fileId = req.params.id;

        const adminData = await fetchAdminData();
        const admin = adminData.find((row) => row[2] === userId);
        const userName = admin?.[0];

        const data = await fetchData();
        const rowIndex = findRowByFileId(data, fileId);
        if (rowIndex === -1) {
            return res.status(404).json({ success: false, Error: "Member not found!" })
        }

        const fullInfo = data[rowIndex];
        if (fullInfo[COL.PAID] === "Yes") {
            return res.status(409).json({ success: false, Error: "This member is already approved." })
        }

        // Applications saved before the fee was stored at signup have no amount, so work it out from the address
        const storedAmount = Number(fullInfo[COL.AMOUNT]);
        const amount = [CAMPUS_FEE, NEARBY_FEE].includes(storedAmount) ? storedAmount : getMembershipFee(fullInfo[COL.ADDRESS]);

        const paymentMethod = fullInfo[COL.PAYMENT_MODE] === PAYMENT_MODE.ONLINE ? PAYMENT_METHOD.UPI : PAYMENT_METHOD.CASH;
        const paymentDate = formatSheetDate(getIstDateParts());
        const sheetRow = rowIndex + 2;
        const sheets = await accessGoogleSheet();
        // One request for both ranges, so a member can never be half approved
        const response = await sheets.spreadsheets.values.batchUpdate({
            spreadsheetId,
            resource: {
                valueInputOption: "USER_ENTERED",
                data: [
                    { range: `UserData!L${sheetRow}`, values: [["Yes", amount, userName]] },
                    { range: `UserData!R${sheetRow}`, values: [[paymentMethod, paymentDate]] },
                ],
            },
        });

        const isPaymentSaved = await savePayment(sheets, {
            date: paymentDate, name: fullInfo[COL.NAME], type: PAYMENT_TYPE.NEW, amount,
            method: paymentMethod, approvedBy: userName, memberId: fileId,
        });

        const firstName = fullInfo[COL.NAME];
        const fullName = capitalizeFullName(fullInfo[COL.NAME]);

        const pdfBuffer = await createPdf(fullName, fullInfo, amount, userName, paymentMethod);

        // Create attachments
        let attachments = [
            {
                filename: "gym-registration-receipt.pdf",
                content: pdfBuffer,
                contentType: "application/pdf"
            },
        ]



        // Gmail data
        let subject = "Welcome to Navyug Gym! Your Membership is Approved! 🎉"
        let text = `
Dear ${firstName},
We’re thrilled to welcome you to Navyug Gym! Your membership registration has been approved, and we look forward to being a part of your fitness journey.

Here are the next steps and some important details:
    1] Getting Started: Our team will provide a guided orientation of our facilities on your first visit.Feel free to ask any questions to make the most out of your experience with us!
    2] Schedule and Timing: Navyug Gym is open from:- Monday to Saturday: 6:00 AM to 10:00 AM and 4:00 PM to 10:00 PM.
    3] Stay Connected: 
            - Join our official WhatsApp group for updates and announcements: https://chat.whatsapp.com/Csig12I7EnyH3l2G4Aaafl.
            - ${CONTACT_LINES}

What to Bring on Your First Day:
- Gym attire and any personal equipment you might need.
- A positive attitude and enthusiasm for a great workout!

Please Note: We have attached a document to this email with additional details about your membership.Kindly review it for a smooth start with us.

Thank you for choosing Navyug Gym.We are excited to help you achieve your fitness goals!

Best regards,
Navyug Gym Team
        `

        const problems = [];
        if (!isPaymentSaved) {
            problems.push("the payment is not in the collection report yet. The daily job will add it");
        }
        if (response.status === 200) {
            try {
                await sendMails(fullInfo[1], subject, text, attachments);
            } catch (mailError) {
                // The approval is already saved in the sheet; tell the admin the receipt did not go out.
                problems.push("the receipt email could not be sent. Please send the receipt manually");
            }
        }

        if (problems.length > 0) {
            return res.status(200).json({ success: true, Data: `Member approved, but ${problems.join(". Also, ")}.` })
        }
        return res.status(200).json({ success: true, Data: "Successfully Add Member" })


    } catch (error) {
        console.log(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}



// Delete method use when we accept the payment if you want to delete because of some information mistake.
async function deletePendingUserData(req, res) {
    try {

        const fileId = req.params.id;

        let data = await fetchData();

        const sheets = await accessGoogleSheet();
        const auth = await getAuth();
        // Obtain an authenticated client
        const drive = google.drive({ version: "v3", auth })
        let response;

        for (let j = 0; j < data.length; j++) {

            if (data[j][4] === fileId) {

                try {
                    await drive.files.delete({ fileId: fileId });
                    response = await sheets.spreadsheets.values.clear({
                        spreadsheetId,
                        range: `UserData!A${j + 2}:${LAST_COLUMN}${j + 2}`,
                    })


                } catch (error) {
                    console.log("Error during Deleting: ", error)
                }
            }
        }

        return res.status(200).json({ success: true, Data: response })


    } catch (error) {
        console.log(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}


// Using Google drive image.
async function fetchImage(req, res) {
    try {
        // let imageUrl = "https://res.cloudinary.com/dpkaxrntd/image/upload/v1729657532/iqgpcl1hnra06rdi1e93.jpg"

        const fileId = req.params.id;

        // Drive file IDs are URL-safe tokens; anything else would change the upstream URL
        if (!/^[A-Za-z0-9_-]+$/.test(fileId)) {
            return res.status(400).json({ success: false, Error: "Invalid member ID!" })
        }

        let imageUrl = `https://lh3.googleusercontent.com/d/${fileId}`

        // Download the image as a buffer using axios
        // const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
        const response = await fetch(imageUrl, {
            method: 'GET', // You can use 'GET' or leave it out as it's the default
        });

        if (!response.ok) {
            throw new Error('Network response was not ok');
        }

        // Convert the response to an ArrayBuffer
        const arrayBuffer = await response.arrayBuffer();

        // Convert the buffer to base64
        // const imageBase64 = Buffer.from(response.data, 'binary').toString('base64');
        const imageBase64 = Buffer.from(arrayBuffer).toString('base64');
        const imageMimeType = 'image/jpeg'; // Update this if using a different image type (e.g., image/png)

        // Send the base64 string back to the frontend
        return res.status(200).json({
            success: true,
            imageLink: `data:${imageMimeType};base64,${imageBase64}`,
        });
        // return res.status(200).json({ success: true, imageUrl });



    } catch (error) {
        console.log(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}




// Fetch Home data


// Fetch Home data
async function fetchHomeData(req, res) {
    try {

        const userId = req.user.id;
        let data = await fetchData();
        let adminData = await fetchAdminData();
        let adminFirstName;
        // let authority;
        let totalMembers = 0;
        let insiderMembers = 0;
        let outsiderMembers = 0;
        let morningMembers = 0;
        let eveningMembers = 0;
        let membersBelowFifteen = 0;
        let fifteenToTwenty = 0;
        let twentyToThirty = 0;
        let membersAboveThirty = 0;

        let actuallyMember = [];

        const { year, month, day } = getIstDateParts();

        // Format the date:
        const formattedDate
            = `${day.toString().padStart(2, '0')}-${month.toString().padStart(2, '0')}-${year}`;


        //Validate the User
        for (let i = 0; i < adminData.length; i++) {

            // Admin Verification
            if (adminData[i][2] === userId) {
                adminFirstName = adminData[i][0].split(" ")[0]
                break;
            }
        }



        for (let j = 0; j < data.length; j++) {
            // The amount is stored at signup, so only approved rows are members
            if (data[j][11] !== "Yes") continue;

            // Member type: Insider or Outsider
            if (data[j][12] === "3000" || data[j][12] === "2000") {
                insiderMembers++;
                actuallyMember.push(data[j]);

            } else if (data[j][12] === "6000" || data[j][12] === "5000") {
                outsiderMembers++;
                actuallyMember.push(data[j]);
            }
            // // Only count active members with payment accepted and not deleted
            // // data[j][11] === "Yes" means payment is accepted
            // // data[j][15] === "No" means member is not deleted/expired
            // // data[j][12] is the membership fee (3000 for insider, 6000 for outsider)
            // if (data[j].length !== 0 && data[j][11] === "Yes" && data[j][15] === "No") {
            //     // Check if membership is still active (end date hasn't passed)
            //     let endDate = data[j][6];
            //     if (endDate) {
            //         const [endDay, endMonth, endYear] = endDate.split("-").map(Number);
            //         const endDeadlineDate = new Date(endYear, endMonth - 1, endDay);
            //         const currentDateCheck = new Date(year, month - 1, day);

            //         // Only count if membership hasn't expired
            //         if (currentDateCheck.getTime() <= endDeadlineDate.getTime()) {
            //             // Member type: Insider or Outsider
            //             if (data[j][12] === "3000") {
            //                 insiderMembers++;
            //                 actuallyMember.push(data[j]);
            //             } else if (data[j][12] === "6000") {
            //                 outsiderMembers++;
            //                 actuallyMember.push(data[j]);
            //             }
            //         }
            //     }
            // }
        }

        for (let j = 0; j < actuallyMember.length; j++) {

            // Time slot: Morning or Evening
            if (actuallyMember[j][10] === "Morning") {
                morningMembers++;
            } else if (actuallyMember[j][10] === "Evening") {
                eveningMembers++;
            }

            // Age categories - Only one of these will execute per iteration
            const age = actuallyMember[j][8];
            if (age <= 15) {
                membersBelowFifteen++;
            } else if (age <= 20) {
                fifteenToTwenty++;
            } else if (age <= 30) {
                twentyToThirty++;
            } else {
                membersAboveThirty++;
            }
        }

        // Total Members
        totalMembers = actuallyMember.length;

        return res.status(200).json({ success: true, Data: { adminFirstName, totalMembers, insiderMembers, outsiderMembers, morningMembers, eveningMembers, membersBelowFifteen, fifteenToTwenty, twentyToThirty, membersAboveThirty } })


    } catch (error) {
        console.log(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}





// Fetch data those according the month name
async function fetchDataMonthWise(req, res) {
    try {

        // Fetch Month Number
        const monthNum = req.params.month;


        // Fetch Data
        let data = await fetchData();
        let monthWiseData = [];


        for (let item = 0; item < data.length; item++) {

            // if (data[item][15] === "No" && data[item][11] === "Yes" && (data[item][5].split('-')[1]) === monthNum) {

            //     monthWiseData.push(data[item])
            // }

            if (
                data[item][15] === "No" &&
                data[item][11] === "Yes" &&
                (parseInt(data[item][5].split('-')[1], 10) === parseInt(monthNum, 10))
            ) {
                monthWiseData.push(data[item]);
                // console.log(data[item])
            }

        }


        // Sort in Decending order (youngest first)
        monthWiseData.sort((a, b) => {
            const dateA = new Date(a[5].split('-').reverse().join('-'));
            const dateB = new Date(b[5].split('-').reverse().join('-'));
            return dateB - dateA;
        });

        return res.status(200).json({ success: true, Data: monthWiseData })


    } catch (error) {
        console.log(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}



// Fetch days for subscription end
async function fetchDaysForSubscriptionEnd(req, res) {
    try {

        // Fetch Data
        let adminData = await fetchAdminData();

        let previousDate = adminData[0][5];


        return res.status(200).json({ success: true, Data: previousDate })


    } catch (error) {
        console.log(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}


// Function for finding alphabhet
function getAlphabetFromNumber(num) {
    if (num < 1 || num > 26) {
        return "Invalid number! Enter a number between 1 and 26.";
    }
    // Convert number to corresponding alphabet
    return String.fromCharCode(64 + num); // 'A' is 65 in ASCII
}



// Monthly visit counters live on this AdminData row (cols A–L, one per month).
const VISIT_COUNTER_SHEET_ROW = 7;
// fetchAdminData drops the header row, so sheet row N is at index N - 2.
const VISIT_COUNTER_ADMIN_INDEX = VISIT_COUNTER_SHEET_ROW - 2;

// Count web visit
async function countWebVisit(req, res) {
    try {

        let adminData = await fetchAdminData();
        // Update data for sending email to Main Admin
        const sheets = await accessGoogleSheet();

        const month = getIstDateParts().month - 1; // 0-indexed, matches adminData month columns

        let countVisit = Number(adminData[VISIT_COUNTER_ADMIN_INDEX][month]) + 1;

        let letter = await getAlphabetFromNumber(month + 1);

        // console.log(countVisit);
        let response = await sheets.spreadsheets.values.update({
            spreadsheetId,
            range: `AdminData!${letter}${VISIT_COUNTER_SHEET_ROW}`,              //WHen we add the admin at that time we need to change in the data
            valueInputOption: "USER_ENTERED",
            resource: { values: [[countVisit]] }
        })

        return res.status(200).json({ success: true, Data: "Success" })

    } catch (error) {
        console.log(error.message);
        return res.status(500).json({ success: false, Error: "Internal Serval Error Occured!" })
    }
}





module.exports = {
    accessGoogleSheet,
    fetchData,
    fetchAdminData,
    createUser,
    fetchPaymentDetails,
    checkRenewal,
    requestRenewal,
    fetchRenewal,
    renewMembership,
    cancelRenewalRequest,
    loginAdmin,
    searchUser,
    fetchFeesPendingData,
    feesDeadlineData,
    acceptFeesPayment,
    deletePendingUserData,
    fetchImage,
    fetchHomeData,
    feesSubscriptionEndData,
    runDailyMaintenance,
    fetchDataMonthWise,
    fetchDaysForSubscriptionEnd,
    countWebVisit
}

