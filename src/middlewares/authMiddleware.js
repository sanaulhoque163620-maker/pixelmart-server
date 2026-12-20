import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../config/auth.js";
import { getDB } from "../config/db.js";
import { ObjectId } from "mongodb";

export const verifyToken = async (req, res, next) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session || !session.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized access. Please log in.",
      });
    }

    const db = getDB();
    const userQuery = ObjectId.isValid(session.user.id)
      ? { $or: [{ _id: new ObjectId(session.user.id) }, { id: session.user.id }, { email: session.user.email }] }
      : { $or: [{ id: session.user.id }, { email: session.user.email }] };

    const dbUser = await db.collection("user").findOne(userQuery);

    if (!dbUser) {
      return res.status(401).json({
        success: false,
        message: "User record not found.",
      });
    }

    if (dbUser.status === "blocked") {
      return res.status(403).json({
        success: false,
        message: "Your account has been blocked by an administrator.",
      });
    }

    req.user = {
      id: dbUser._id.toString(),
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role || "Buyer",
      status: dbUser.status || "active",
      isVerifiedSeller: dbUser.isVerifiedSeller || false,
    };

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired session token.",
    });
  }
};

export const verifyAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "Admin") {
    return res.status(403).json({
      success: false,
      message: "Forbidden. Admin access required.",
    });
  }
  next();
};

export const verifySeller = (req, res, next) => {
  if (!req.user || req.user.role !== "Seller") {
    return res.status(403).json({
      success: false,
      message: "Forbidden. Seller access required.",
    });
  }
  next();
};

export const verifyBuyer = (req, res, next) => {
  if (!req.user || !["Buyer", "Seller", "Admin"].includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: "Forbidden. Buyer access required.",
    });
  }
  next();
};
