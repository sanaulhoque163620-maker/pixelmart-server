import express from "express";
import {
  createReview,
  getProductReviews,
  getFeaturedReviews,
  getBuyerReviews,
  updateBuyerReview,
  deleteBuyerReview,
  getSellerReviews,
  getAllAdminReviews,
  deleteAdminReview,
} from "./review.controller.js";
import { verifyToken, verifyBuyer, verifySeller, verifyAdmin } from "../../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/featured", getFeaturedReviews);
router.get("/product/:productId", getProductReviews);

router.post("/", verifyToken, verifyBuyer, createReview);
router.get("/buyer/my-reviews", verifyToken, verifyBuyer, getBuyerReviews);
router.patch("/buyer/:id", verifyToken, verifyBuyer, updateBuyerReview);
router.delete("/buyer/:id", verifyToken, verifyBuyer, deleteBuyerReview);

router.get("/seller/my-product-reviews", verifyToken, verifySeller, getSellerReviews);

router.get("/admin/all", verifyToken, verifyAdmin, getAllAdminReviews);
router.delete("/admin/:id", verifyToken, verifyAdmin, deleteAdminReview);

export default router;
