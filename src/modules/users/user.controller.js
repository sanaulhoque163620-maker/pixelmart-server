import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

const buildUserFilter = (id) => {
  if (ObjectId.isValid(id)) {
    return { $or: [{ _id: new ObjectId(id) }, { id }] };
  }
  return { id };
};

export const getCurrentUser = async (req, res, next) => {
  try {
    const db = getDB();
    const user = await db.collection("user").findOne(buildUserFilter(req.user.id));
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    res.json({
      success: true,
      data: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        image: user.image || "",
        role: user.role || "Buyer",
        status: user.status || "active",
        phone: user.phone || "",
        bio: user.bio || "",
        wishlist: typeof user.wishlist === "string" ? JSON.parse(user.wishlist || "[]") : user.wishlist || [],
        isVerifiedSeller: user.isVerifiedSeller || false,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const db = getDB();
    const { name, image, phone, bio } = req.body;
    const updateData = { updatedAt: new Date() };

    if (name !== undefined) updateData.name = name;
    if (image !== undefined) updateData.image = image;
    if (phone !== undefined) updateData.phone = phone;
    if (bio !== undefined) updateData.bio = bio;

    await db.collection("user").updateOne(buildUserFilter(req.user.id), { $set: updateData });
    res.json({ success: true, message: "Profile updated successfully" });
  } catch (error) {
    next(error);
  }
};

export const toggleWishlist = async (req, res, next) => {
  try {
    const db = getDB();
    const { productId } = req.body;
    if (!productId) {
      return res.status(400).json({ success: false, message: "Product ID is required" });
    }

    const user = await db.collection("user").findOne(buildUserFilter(req.user.id));
    let currentList = [];
    if (user?.wishlist) {
      currentList = typeof user.wishlist === "string" ? JSON.parse(user.wishlist) : user.wishlist;
    }

    const exists = currentList.includes(productId);
    const updatedList = exists
      ? currentList.filter((item) => item !== productId)
      : [...currentList, productId];

    await db.collection("user").updateOne(buildUserFilter(req.user.id), {
      $set: { wishlist: JSON.stringify(updatedList) },
    });

    res.json({
      success: true,
      message: exists ? "Removed from wishlist" : "Added to wishlist",
      wishlist: updatedList,
    });
  } catch (error) {
    next(error);
  }
};

export const getWishlistProducts = async (req, res, next) => {
  try {
    const db = getDB();
    const user = await db.collection("user").findOne(buildUserFilter(req.user.id));
    let currentList = [];
    if (user?.wishlist) {
      currentList = typeof user.wishlist === "string" ? JSON.parse(user.wishlist) : user.wishlist;
    }

    const objectIds = currentList.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
    const products = await db
      .collection("products")
      .find({ _id: { $in: objectIds }, status: "Approved" })
      .toArray();

    res.json({ success: true, data: products });
  } catch (error) {
    next(error);
  }
};

export const getAllUsers = async (req, res, next) => {
  try {
    const db = getDB();
    const users = await db
      .collection("user")
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    const formatted = users.map((u) => ({
      id: u._id.toString(),
      name: u.name,
      email: u.email,
      image: u.image || "",
      role: u.role || "Buyer",
      status: u.status || "active",
      phone: u.phone || "",
      bio: u.bio || "",
      isVerifiedSeller: u.isVerifiedSeller || false,
      createdAt: u.createdAt,
    }));

    res.json({ success: true, data: formatted });
  } catch (error) {
    next(error);
  }
};

export const updateUserRole = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { role } = req.body;
    const allowedRoles = ["Admin", "Seller", "Buyer"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ success: false, message: "Invalid role specified" });
    }

    const targetUser = await db.collection("user").findOne(buildUserFilter(id));
    if (!targetUser) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (targetUser.role === "Admin" && role !== "Admin") {
      const activeAdmins = await db
        .collection("user")
        .countDocuments({ role: "Admin", status: { $ne: "blocked" } });
      if (activeAdmins <= 1) {
        return res.status(400).json({
          success: false,
          message: "Cannot demote the only active Admin account",
        });
      }
    }

    await db.collection("user").updateOne(buildUserFilter(id), {
      $set: { role, updatedAt: new Date() },
    });

    res.json({ success: true, message: `User role updated to ${role}` });
  } catch (error) {
    next(error);
  }
};

export const updateUserStatus = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { status } = req.body;

    if (!["active", "blocked"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }

    const targetUser = await db.collection("user").findOne(buildUserFilter(id));
    if (!targetUser) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (targetUser.role === "Admin" && status === "blocked") {
      const activeAdmins = await db
        .collection("user")
        .countDocuments({ role: "Admin", status: { $ne: "blocked" } });
      if (activeAdmins <= 1) {
        return res.status(400).json({
          success: false,
          message: "Cannot block the only active Admin account",
        });
      }
    }

    await db.collection("user").updateOne(buildUserFilter(id), {
      $set: { status, updatedAt: new Date() },
    });

    res.json({ success: true, message: `User status updated to ${status}` });
  } catch (error) {
    next(error);
  }
};

export const getPublicSellerProfile = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const user = await db.collection("user").findOne(buildUserFilter(id));
    if (!user || user.role !== "Seller") {
      return res.status(404).json({ success: false, message: "Seller not found" });
    }

    const sellerInfo = await db.collection("sellerApplications").findOne({ userId: user._id.toString() });
    const products = await db
      .collection("products")
      .find({ sellerId: user._id.toString(), status: "Approved" })
      .sort({ createdAt: -1 })
      .toArray();

    res.json({
      success: true,
      data: {
        id: user._id.toString(),
        name: user.name,
        image: user.image || "",
        bio: user.bio || "",
        isVerifiedSeller: user.isVerifiedSeller || false,
        storeName: sellerInfo?.storeName || user.name,
        storeDescription: sellerInfo?.storeDescription || user.bio || "",
        products,
      },
    });
  } catch (error) {
    next(error);
  }
};
