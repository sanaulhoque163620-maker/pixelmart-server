# PixelMart — Backend API Server

## Project Purpose
PixelMart is a multi-vendor digital product marketplace where independent creators publish and sell digital assets (website templates, UI kits, source code, illustrations, e-books, and presentation decks), and buyers securely purchase and download them.

## Live URLs
- **Live Frontend URL:** `https://pixelmart-client-xi.vercel.app`
- **Live Backend API URL:** `https://pixelmart-server-silk.vercel.app`

## Demo Credentials
- **Admin 1:** `admin@pixelmart.com` / `Admin123`
- **Admin 2:** `sanaulhoque163620@gmail.com` / `Admin123`
- **Seller 1:** `golam@kabir.com` / `Golam123`
- **Seller 2:** `zara@bhuyan.com` / `Zara123`
- **Buyer 1:** `robiul@islam.com` / `Robiul123`
- **Buyer 2:** `samia@904.com` / `Samia123`

## Key Features & Architecture
- **Authentication & Role-Based Access Control (RBAC):** Powered by Better Auth with MongoDB Adapter and custom Express role middlewares (`verifyToken`, `verifyAdmin`, `verifySeller`, `verifyBuyer`).
- **How Better Auth is Verified by Express:** On every protected request, `verifyToken` extracts cookies/headers using `fromNodeHeaders(req.headers)` and validates the session via `auth.api.getSession()`. It then resolves the authoritative user role and account status directly from MongoDB `user` collection, blocking suspended accounts and preventing client-side role spoofing.
- **Server-Side Search, Filtering, Sorting & Pagination:** Full MongoDB aggregation pipeline supporting keyword search across title, description, seller, and tags, combined with category, effective price range, rating, file type filters, dynamic sorting, and pagination metadata.
- **MongoDB Aggregation & Indexing:** Compound and text indexes on `products`, `orders`, `reviews`, and `user` collections alongside real-time aggregation pipelines for Buyer, Seller (10% platform commission / 90% net earnings), and Admin analytics.
- **Payment Gateway & Coupons:** Server-side SSLCommerz payment initiation, validation callbacks (`success`, `fail`, `cancel`), and promotional coupon validation.
- **AI Product Recommendations:** Express endpoint integrating Google Gemini API (`@google/generative-ai`) with intelligent keyword fallback to recommend relevant marketplace products.

## NPM Packages Used
`express`, `mongodb`, `better-auth`, `cors`, `dotenv`, `cookie-parser`, `jsonwebtoken`, `sslcommerz-lts`, `@google/generative-ai`, `multer`, `nodemon`