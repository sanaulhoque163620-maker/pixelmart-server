import express from "express";
import {
  applyForSeller,
  getMySellerApplication,
  getAllSellerApplications,
  reviewSellerApplication,
  requestSellerVerification,
  reviewSellerVerification,
  getFeaturedCreators,
} from "./seller.controller.js";
import { verifyToken, verifyAdmin, verifySeller } from "../../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/featured", getFeaturedCreators);
router.post("/apply", verifyToken, applyForSeller);
router.get("/my-application", verifyToken, getMySellerApplication);
router.post("/verify-request", verifyToken, verifySeller, requestSellerVerification);

router.get("/", verifyToken, verifyAdmin, getAllSellerApplications);
router.patch("/:id/review", verifyToken, verifyAdmin, reviewSellerApplication);
router.patch("/:id/verify", verifyToken, verifyAdmin, reviewSellerVerification);

export default router;
