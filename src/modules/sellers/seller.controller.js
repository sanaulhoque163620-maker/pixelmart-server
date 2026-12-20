import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

const buildUserFilter = (id) => {
  if (ObjectId.isValid(id)) {
    return { $or: [{ _id: new ObjectId(id) }, { id }] };
  }
  return { id };
};

export const applyForSeller = async (req, res, next) => {
  try {
    const db = getDB();
    const { storeName, storeDescription, portfolioUrl, expertise, phone } = req.body;

    if (!storeName || !storeDescription) {
      return res.status(400).json({
        success: false,
        message: "Store Name and Store Description are required",
      });
    }

    if (req.user.role === "Seller") {
      return res.status(400).json({
        success: false,
        message: "You are already an approved Seller",
      });
    }

    const existing = await db.collection("sellerApplications").findOne({
      userId: req.user.id,
      status: "Pending",
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: "You already have a pending seller application",
      });
    }

    const application = {
      userId: req.user.id,
      userName: req.user.name,
      userEmail: req.user.email,
      storeName,
      storeDescription,
      portfolioUrl: portfolioUrl || "",
      expertise: expertise || "",
      phone: phone || "",
      status: "Pending",
      verificationStatus: "Unverified",
      rejectionReason: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await db.collection("sellerApplications").insertOne(application);

    res.status(201).json({
      success: true,
      message: "Seller application submitted successfully",
      data: { _id: result.insertedId, ...application },
    });
  } catch (error) {
    next(error);
  }
};

export const getMySellerApplication = async (req, res, next) => {
  try {
    const db = getDB();
    const application = await db
      .collection("sellerApplications")
      .findOne({ userId: req.user.id }, { sort: { createdAt: -1 } });

    res.json({ success: true, data: application || null });
  } catch (error) {
    next(error);
  }
};

export const getAllSellerApplications = async (req, res, next) => {
  try {
    const db = getDB();
    const applications = await db
      .collection("sellerApplications")
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    res.json({ success: true, data: applications });
  } catch (error) {
    next(error);
  }
};

export const reviewSellerApplication = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { status, rejectionReason } = req.body;

    if (!["Approved", "Rejected"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }

    const application = await db
      .collection("sellerApplications")
      .findOne({ _id: new ObjectId(id) });

    if (!application) {
      return res.status(404).json({ success: false, message: "Application not found" });
    }

    await db.collection("sellerApplications").updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status,
          rejectionReason: status === "Rejected" ? rejectionReason || "Does not meet seller criteria" : "",
          updatedAt: new Date(),
        },
      }
    );

    if (status === "Approved") {
      await db.collection("user").updateOne(buildUserFilter(application.userId), {
        $set: { role: "Seller", updatedAt: new Date() },
      });
    }

    res.json({
      success: true,
      message: `Seller application ${status.toLowerCase()} successfully`,
    });
  } catch (error) {
    next(error);
  }
};

export const requestSellerVerification = async (req, res, next) => {
  try {
    const db = getDB();
    const { identityInfo, businessDetails } = req.body;

    await db.collection("sellerApplications").updateOne(
      { userId: req.user.id },
      {
        $set: {
          verificationStatus: "Pending",
          verificationDetails: { identityInfo, businessDetails, submittedAt: new Date() },
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );

    res.json({ success: true, message: "Verification request submitted" });
  } catch (error) {
    next(error);
  }
};

export const reviewSellerVerification = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { verificationStatus } = req.body;

    if (!["Verified", "Rejected"].includes(verificationStatus)) {
      return res.status(400).json({ success: false, message: "Invalid verification status" });
    }

    const application = await db
      .collection("sellerApplications")
      .findOne({ _id: new ObjectId(id) });

    if (!application) {
      return res.status(404).json({ success: false, message: "Seller record not found" });
    }

    await db.collection("sellerApplications").updateOne(
      { _id: new ObjectId(id) },
      { $set: { verificationStatus, updatedAt: new Date() } }
    );

    await db.collection("user").updateOne(buildUserFilter(application.userId), {
      $set: { isVerifiedSeller: verificationStatus === "Verified" },
    });

    res.json({ success: true, message: `Seller verification marked as ${verificationStatus}` });
  } catch (error) {
    next(error);
  }
};

export const getFeaturedCreators = async (req, res, next) => {
  try {
    const db = getDB();
    const creators = await db
      .collection("user")
      .aggregate([
        { $match: { role: "Seller", status: "active" } },
        {
          $addFields: {
            sellerIdStr: { $toString: "$_id" },
          },
        },
        {
          $lookup: {
            from: "products",
            let: { sid: "$sellerIdStr" },
            pipeline: [
              { $match: { $expr: { $and: [{ $eq: ["$sellerId", "$$sid"] }, { $eq: ["$status", "Approved"] }] } } },
            ],
            as: "approvedProducts",
          },
        },
        {
          $project: {
            id: "$sellerIdStr",
            name: 1,
            image: { $ifNull: ["$image", ""] },
            isVerifiedSeller: { $ifNull: ["$isVerifiedSeller", false] },
            productCount: { $size: "$approvedProducts" },
          },
        },
        { $sort: { productCount: -1 } },
        { $limit: 6 },
      ])
      .toArray();

    res.json({ success: true, data: creators });
  } catch (error) {
    next(error);
  }
};
