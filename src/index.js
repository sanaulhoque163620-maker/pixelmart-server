import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import { toNodeHandler } from "better-auth/node";
import { connectDB, getDB } from "./config/db.js";
import { auth } from "./config/auth.js";

import userRoutes from "./modules/users/user.routes.js";
import sellerRoutes from "./modules/sellers/seller.routes.js";
import productRoutes from "./modules/products/product.routes.js";
import orderRoutes from "./modules/orders/order.routes.js";
import paymentRoutes from "./modules/payments/payment.routes.js";
import reviewRoutes from "./modules/reviews/review.routes.js";
import aiRoutes from "./modules/ai/ai.routes.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origin.includes("localhost") || origin.endsWith(".vercel.app")) {
        callback(null, true);
      } else {
        callback(null, process.env.CLIENT_URL);
      }
    },

    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Cookie"],
  })
);


app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});
app.use("/api/auth", toNodeHandler(auth));
app.use("/api/users", userRoutes);
app.use("/api/sellers", sellerRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/ai", aiRoutes);

app.post("/api/seed", async (req, res, next) => {
  try {
    const db = getDB();
    const { adminEmail } = req.body;
    if (adminEmail) {
      await db.collection("user").updateOne(
        { email: adminEmail },
        { $set: { role: "Admin", status: "active" } }
      );
    }

    const existingCount = await db.collection("products").countDocuments();
    if (existingCount === 0) {
      const sampleProducts = [
        {
          title: "NextCommerce Pro — Full-Stack E-Commerce UI Kit",
          category: "Website Templates",
          shortDescription: "Modern responsive Next.js & Tailwind CSS storefront template with 35+ pre-built pages.",
          fullDescription: "NextCommerce Pro is a production-ready e-commerce template built with Next.js App Router, Tailwind CSS, and modular components. Includes product filtering, cart drawer, checkout layouts, and dark mode support.",
          thumbnail: "https://unsplash.com",
          previewImages: [
            "https://unsplash.com",
            "https://unsplash.com"
          ],
          fileKey: "https://github.com",
          fileName: "nextcommerce-pro-v1.zip",
          price: 49,
          discountPrice: 35,
          tags: ["nextjs", "tailwind", "ecommerce", "template", "react"],
          fileType: "ZIP",
          fileSize: "24.5 MB",
          sellerId: "seed-seller-1",
          sellerName: "Studio Craft",
          sellerEmail: "studio@pixelmart.com",
          status: "Approved",
          rejectionReason: "",
          totalSales: 142,
          averageRating: 4.9,
          reviewCount: 2,
          updateLog: [{ note: "Updated to Next.js 15 and added new checkout components", updatedAt: new Date() }],
          createdAt: new Date(Date.now() - 86400000 * 5),
          updatedAt: new Date(),
        },
        {
          title: "FinTech SaaS Dashboard UI System",
          category: "UI Kits",
          shortDescription: "Comprehensive Figma & React UI kit for banking, crypto, and analytics dashboards.",
          fullDescription: "Design and ship financial web applications 10x faster with 180+ customizable components, interactive chart layouts, and accessible color tokens.",
          thumbnail: "https://unsplash.com",
          previewImages: [
            "https://unsplash.com"
          ],
          fileKey: "https://github.com",
          fileName: "fintech-ui-kit.fig",
          price: 39,
          discountPrice: null,
          tags: ["figma", "dashboard", "fintech", "ui kit", "analytics"],
          fileType: "FIG",
          fileSize: "68.2 MB",
          sellerId: "seed-seller-2",
          sellerName: "PixelForge Labs",
          sellerEmail: "forge@pixelmart.com",
          status: "Approved",
          rejectionReason: "",
          totalSales: 98,
          averageRating: 4.8,
          reviewCount: 1,
          updateLog: [],
          createdAt: new Date(Date.now() - 86400000 * 4),
          updatedAt: new Date(),
        },
        {
          title: "AI SaaS Boilerplate — Node, Express & Auth Starter",
          category: "Source Code",
          shortDescription: "Complete REST API & authentication starter kit with role-based access and payments.",
          fullDescription: "Skip weeks of setup with our clean modular Express.js + MongoDB starter kit featuring JWT verification, role middlewares, rate limiting, and webhook handlers.",
          thumbnail: "https://unsplash.com",
          previewImages: [
            "https://unsplash.com"
          ],
          fileKey: "https://github.com",
          fileName: "ai-saas-boilerplate.zip",
          price: 59,
          discountPrice: 45,
          tags: ["nodejs", "express", "boilerplate", "api", "saas"],
          fileType: "ZIP",
          fileSize: "12.8 MB",
          sellerId: "seed-seller-1",
          sellerName: "Studio Craft",
          sellerEmail: "studio@pixelmart.com",
          status: "Approved",
          rejectionReason: "",
          totalSales: 215,
          averageRating: 5.0,
          reviewCount: 1,
          updateLog: [],
          createdAt: new Date(Date.now() - 86400000 * 3),
          updatedAt: new Date(),
        },
        {
          title: "3D Isometric Tech & Startup Illustrations Pack",
          category: "Illustrations",
          shortDescription: "45 high-resolution 3D rendered PNG & Blender source illustrations for landing pages.",
          fullDescription: "Elevate your SaaS landing pages and pitch decks with crisp 3D isometric scenes covering cloud computing, AI workflows, mobile apps, and remote teamwork.",
          thumbnail: "https://unsplash.com",
          previewImages: [
            "https://unsplash.com"
          ],
          fileKey: "https://github.com",
          fileName: "3d-isometric-pack.zip",
          price: 29,
          discountPrice: 19,
          tags: ["3d", "illustrations", "png", "landing page", "graphics"],
          fileType: "PNG",
          fileSize: "145.0 MB",
          sellerId: "seed-seller-3",
          sellerName: "Aura Visuals",
          sellerEmail: "aura@pixelmart.com",
          status: "Approved",
          rejectionReason: "",
          totalSales: 76,
          averageRating: 4.7,
          reviewCount: 0,
          updateLog: [],
          createdAt: new Date(Date.now() - 86400000 * 2),
          updatedAt: new Date(),
        },
        {
          title: "Full-Stack System Design Handbook (2026 Edition)",
          category: "E-Books",
          shortDescription: "240-page practical guide on scalable architectures, caching, indexing, and microservices.",
          fullDescription: "Written by senior principal engineers, this illustrated PDF handbook breaks down real-world architecture patterns with clear diagrams and performance benchmarks.",
          thumbnail: "https://unsplash.com",
          previewImages: [
            "https://unsplash.com"
          ],
          fileKey: "https://w3.org",
          fileName: "system-design-handbook-2026.pdf",
          price: 25,
          discountPrice: null,
          tags: ["ebook", "system design", "architecture", "pdf", "engineering"],
          fileType: "PDF",
          fileSize: "18.4 MB",
          sellerId: "seed-seller-2",
          sellerName: "PixelForge Labs",
          sellerEmail: "forge@pixelmart.com",
          status: "Approved",
          rejectionReason: "",
          totalSales: 184,
          averageRating: 4.9,
          reviewCount: 0,
          updateLog: [],
          createdAt: new Date(Date.now() - 86400000),
          updatedAt: new Date(),
        },
        {
          title: "Series A Investor Pitch Deck Presentation",
          category: "Presentation Templates",
          shortDescription: "60 minimal, data-driven slides for startup founders raising seed or Series A funding.",
          fullDescription: "Craft a compelling investor narrative with cleanly structured market sizing, traction charts, financial projection tables, and team slides.",
          thumbnail: "https://unsplash.com",
          previewImages: [
            "https://unsplash.com"
          ],
          fileKey: "https://github.com",
          fileName: "series-a-pitch-deck.pptx",
          price: 22,
          discountPrice: 15,
          tags: ["pitch deck", "presentation", "startup", "slides", "business"],
          fileType: "PPTX",
          fileSize: "32.1 MB",
          sellerId: "seed-seller-3",
          sellerName: "Aura Visuals",
          sellerEmail: "aura@pixelmart.com",
          status: "Approved",
          rejectionReason: "",
          totalSales: 63,
          averageRating: 4.6,
          reviewCount: 0,
          updateLog: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const inserted = await db.collection("products").insertMany(sampleProducts);
      const ids = Object.values(inserted.insertedIds);

      await db.collection("reviews").insertMany([
        {
          productId: ids[0].toString(),
          productTitle: sampleProducts[0].title,
          sellerId: "seed-seller-1",
          buyerId: "seed-buyer-1",
          buyerName: "Tariqul Islam",
          rating: 5,
          comment: "Cleanest Next.js code structure I have ever purchased. Saved me at least two weeks of frontend work!",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          productId: ids[0].toString(),
          productTitle: sampleProducts[0].title,
          sellerId: "seed-seller-1",
          buyerId: "seed-buyer-2",
          buyerName: "Nusrat Jahan",
          rating: 5,
          comment: "Responsive layouts look crisp on both mobile and wide screens. Documentation is super easy to follow.",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          productId: ids[1].toString(),
          productTitle: sampleProducts[1].title,
          sellerId: "seed-seller-2",
          buyerId: "seed-buyer-3",
          buyerName: "Rafiul Karim",
          rating: 5,
          comment: "The auto-layout components in Figma are organized brilliantly. Worth every penny.",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          productId: ids[2].toString(),
          productTitle: sampleProducts[2].title,
          sellerId: "seed-seller-1",
          buyerId: "seed-buyer-4",
          buyerName: "Sadia Rahman",
          rating: 5,
          comment: "Solid backend architecture with clean middleware separation. Ready for production right out of the box.",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);
    }

    res.json({ success: true, message: "Database seeded and admin updated successfully" });
  } catch (error) {
    next(error);
  }
});

app.get("/", (req, res) => {
  res.json({ success: true, message: "PixelMart API Server is Running" });
});

app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

const startServer = async () => {
  try {
    await connectDB();
    app.listen(port, () => {
      console.log(`Server running on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
