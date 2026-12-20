import express from "express";
import {
  createProduct,
  getPublicProducts,
  getFeaturedProducts,
  getTrendingProducts,
  getProductById,
  getSellerProducts,
  updateSellerProduct,
  deleteSellerProduct,
  getAllAdminProducts,
  updateAdminProductStatus,
  deleteAdminProduct,
} from "./product.controller.js";
import { verifyToken, verifySeller, verifyAdmin } from "../../middlewares/authMiddleware.js";

const router = express.Router();

router.get("/", getPublicProducts);
router.get("/featured", getFeaturedProducts);
router.get("/trending", getTrendingProducts);
router.get("/seller/my-products", verifyToken, verifySeller, getSellerProducts);
router.get("/admin/all", verifyToken, verifyAdmin, getAllAdminProducts);
router.get("/:id", getProductById);

router.post("/", verifyToken, verifySeller, createProduct);
router.patch("/seller/:id", verifyToken, verifySeller, updateSellerProduct);
router.delete("/seller/:id", verifyToken, verifySeller, deleteSellerProduct);

router.patch("/admin/:id/status", verifyToken, verifyAdmin, updateAdminProductStatus);
router.delete("/admin/:id", verifyToken, verifyAdmin, deleteAdminProduct);

export default router;
