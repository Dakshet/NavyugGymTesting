const express = require("express");
const { createUser, loginAdmin, fetchFeesPendingData, searchUser, feesDeadlineData, acceptFeesPayment, deletePendingUserData, fetchImage, fetchHomeData, feesSubscriptionEndData, runDailyMaintenance, fetchDataMonthWise, fetchDaysForSubscriptionEnd, countWebVisit, fetchPaymentDetails, checkRenewal, requestRenewal, fetchRenewal, renewMembership, cancelRenewalRequest } = require("../controllers/user");
const { requireCollectionAccess, fetchAdminAccess, fetchCollectionReport, cancelApproval } = require("../controllers/collection");
const { fetchUser } = require("../middleware/fetchUser");
const { verifyCron } = require("../middleware/verifyCron");
const { uploadPhoto } = require("../middleware/uploadPhoto");

const router = express.Router();


router.post("/signup", uploadPhoto, createUser);
// Public: the signed token in the URL is the authorisation
router.get("/payment/:token", fetchPaymentDetails);
router.post("/renewal/check", checkRenewal);
router.post("/renewal/request", requestRenewal);
router.post("/login/admin", loginAdmin);
router.get("/admin/feespending", fetchUser, fetchFeesPendingData);
router.get("/admin/search/", fetchUser, searchUser);
router.get("/admin/feesdeadline", fetchUser, feesDeadlineData);
router.put("/admin/feesaccept/:id", fetchUser, acceptFeesPayment);
router.delete("/admin/deletedata/:id", fetchUser, deletePendingUserData);
router.get("/admin/renewal/:id", fetchUser, fetchRenewal);
router.put("/admin/renewal/:id", fetchUser, renewMembership);
router.delete("/admin/renewal/:id", fetchUser, cancelRenewalRequest);
router.get("/admin/access", fetchUser, fetchAdminAccess);
router.get("/admin/collection", fetchUser, requireCollectionAccess, fetchCollectionReport);
router.put("/admin/collection/cancel/:id", fetchUser, requireCollectionAccess, cancelApproval);
router.get("/admin/fetchimage/:id", fetchUser, fetchImage)
router.get("/admin/homedata", fetchUser, fetchHomeData);
router.get("/admin/feesend", fetchUser, feesSubscriptionEndData);
router.get("/admin/fetchmonthwise/:month", fetchUser, fetchDataMonthWise)
router.get("/admin/fetchdays", fetchUser, fetchDaysForSubscriptionEnd)
router.get("/admin/visitdata", countWebVisit)
// Vercel cron only issues GET requests; verifyCron checks the CRON_SECRET bearer token.
router.get("/cron/daily", verifyCron, runDailyMaintenance);


module.exports = router;