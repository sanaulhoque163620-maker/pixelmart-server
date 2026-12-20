import express from "express";
import {
  getBuyerOrders,
  getSecureDownloadInfo,
  getBuyerDashboardStats,
  getSellerSalesAndEarnings,
  getSellerDashboardStats,
  getAdminDashboardStats,
  getAllAdminOrders,
  updateAdminOrderStatus,
} from "./order.controller.js";
import { verifyToken, verifyBuyer, verifySeller, verifyAdmin } from "../../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/buyer/my-orders", verifyToken, verifyBuyer, getBuyerOrders);
router.get("/buyer/download/:productId", verifyToken, verifyBuyer, getSecureDownloadInfo);
router.get("/buyer/stats", verifyToken, verifyBuyer, getBuyerDashboardStats);

router.get("/seller/sales", verifyToken, verifySeller, getSellerSalesAndEarnings);
router.get("/seller/stats", verifyToken, verifySeller, getSellerDashboardStats);

router.get("/admin/stats", verifyToken, verifyAdmin, getAdminDashboardStats);
router.get("/admin/all", verifyToken, verifyAdmin, getAllAdminOrders);
router.patch("/admin/:id/status", verifyToken, verifyAdmin, updateAdminOrderStatus);

export default router;
