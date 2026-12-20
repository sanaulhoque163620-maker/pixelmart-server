import express from "express";
import {
  initiatePayment,
  handleSslSuccess,
  handleSslFail,
  handleSslCancel,
  getAllAdminPayments,
  createCoupon,
  getCoupons,
  validateCoupon,
} from "./payment.controller.js";
import { verifyToken, verifyBuyer, verifyAdmin } from "../../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/initiate", verifyToken, verifyBuyer, initiatePayment);
router.post("/ssl-success/:tranId", handleSslSuccess);
router.get("/ssl-success/:tranId", handleSslSuccess);
router.post("/ssl-fail/:tranId", handleSslFail);
router.get("/ssl-fail/:tranId", handleSslFail);
router.post("/ssl-cancel/:tranId", handleSslCancel);
router.get("/ssl-cancel/:tranId", handleSslCancel);

router.get("/admin/all", verifyToken, verifyAdmin, getAllAdminPayments);
router.post("/admin/coupons", verifyToken, verifyAdmin, createCoupon);
router.get("/admin/coupons", verifyToken, verifyAdmin, getCoupons);
router.post("/validate-coupon", verifyToken, verifyBuyer, validateCoupon);

export default router;
