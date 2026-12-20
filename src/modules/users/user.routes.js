import express from "express";
import {
  getCurrentUser,
  updateProfile,
  toggleWishlist,
  getWishlistProducts,
  getAllUsers,
  updateUserRole,
  updateUserStatus,
  getPublicSellerProfile,
} from "./user.controller.js";
import { verifyToken, verifyAdmin } from "../../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/me", verifyToken, getCurrentUser);
router.patch("/me", verifyToken, updateProfile);
router.post("/wishlist", verifyToken, toggleWishlist);
router.get("/wishlist", verifyToken, getWishlistProducts);
router.get("/seller-profile/:id", getPublicSellerProfile);

router.get("/", verifyToken, verifyAdmin, getAllUsers);
router.patch("/:id/role", verifyToken, verifyAdmin, updateUserRole);
router.patch("/:id/status", verifyToken, verifyAdmin, updateUserStatus);

export default router;
