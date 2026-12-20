import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

const recalculateProductRating = async (db, productId) => {
  const stats = await db
    .collection("reviews")
    .aggregate([
      { $match: { productId } },
      {
        $group: {
          _id: "$productId",
          avgRating: { $avg: "$rating" },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const averageRating = stats[0] ? Number(stats[0].avgRating.toFixed(1)) : 0;
  const reviewCount = stats[0] ? stats[0].count : 0;

  if (ObjectId.isValid(productId)) {
    await db.collection("products").updateOne(
      { _id: new ObjectId(productId) },
      { $set: { averageRating, reviewCount } }
    );
  }
};

export const createReview = async (req, res, next) => {
  try {
    const db = getDB();
    const { productId, rating, comment } = req.body;

    if (!productId || !rating || !comment) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }

    const numericRating = Number(rating);
    if (numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ success: false, message: "Rating must be between 1 and 5" });
    }

    const product = await db.collection("products").findOne({ _id: new ObjectId(productId) });
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    if (product.sellerId === req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Sellers cannot review their own products",
      });
    }

    const hasPurchased = await db.collection("orders").findOne({
      buyerId: req.user.id,
      paymentStatus: "Paid",
      "items.productId": productId,
    });

    if (!hasPurchased) {
      return res.status(403).json({
        success: false,
        message: "You can only review products you have purchased",
      });
    }

    const existingReview = await db.collection("reviews").findOne({
      productId,
      buyerId: req.user.id,
    });

    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: "You have already reviewed this product",
      });
    }

    const reviewDoc = {
      productId,
      productTitle: product.title,
      sellerId: product.sellerId,
      buyerId: req.user.id,
      buyerName: req.user.name,
      rating: numericRating,
      comment: comment.trim(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await db.collection("reviews").insertOne(reviewDoc);
    await recalculateProductRating(db, productId);

    res.status(201).json({
      success: true,
      message: "Review submitted successfully",
      data: { _id: result.insertedId, ...reviewDoc },
    });
  } catch (error) {
    next(error);
  }
};

export const getProductReviews = async (req, res, next) => {
  try {
    const db = getDB();
    const { productId } = req.params;
    const reviews = await db
      .collection("reviews")
      .find({ productId })
      .sort({ createdAt: -1 })
      .toArray();

    res.json({ success: true, data: reviews });
  } catch (error) {
    next(error);
  }
};

export const getFeaturedReviews = async (req, res, next) => {
  try {
    const db = getDB();
    const reviews = await db
      .collection("reviews")
      .find({ rating: { $gte: 4 } })
      .sort({ createdAt: -1 })
      .limit(6)
      .toArray();

    res.json({ success: true, data: reviews });
  } catch (error) {
    next(error);
  }
};

export const getBuyerReviews = async (req, res, next) => {
  try {
    const db = getDB();
    const reviews = await db
      .collection("reviews")
      .find({ buyerId: req.user.id })
      .sort({ createdAt: -1 })
      .toArray();

    res.json({ success: true, data: reviews });
  } catch (error) {
    next(error);
  }
};

export const updateBuyerReview = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { rating, comment } = req.body;

    const review = await db.collection("reviews").findOne({ _id: new ObjectId(id) });
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }

    if (review.buyerId !== req.user.id) {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    await db.collection("reviews").updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          rating: Number(rating) || review.rating,
          comment: comment ? comment.trim() : review.comment,
          updatedAt: new Date(),
        },
      }
    );

    await recalculateProductRating(db, review.productId);
    res.json({ success: true, message: "Review updated successfully" });
  } catch (error) {
    next(error);
  }
};

export const deleteBuyerReview = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;

    const review = await db.collection("reviews").findOne({ _id: new ObjectId(id) });
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }

    if (review.buyerId !== req.user.id) {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    await db.collection("reviews").deleteOne({ _id: new ObjectId(id) });
    await recalculateProductRating(db, review.productId);

    res.json({ success: true, message: "Review deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const getSellerReviews = async (req, res, next) => {
  try {
    const db = getDB();
    const { productId = "", rating = "" } = req.query;
    const query = { sellerId: req.user.id };

    if (productId && productId !== "All") query.productId = productId;
    if (rating && rating !== "All") query.rating = Number(rating);

    const reviews = await db
      .collection("reviews")
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();

    res.json({ success: true, data: reviews });
  } catch (error) {
    next(error);
  }
};

export const getAllAdminReviews = async (req, res, next) => {
  try {
    const db = getDB();
    const reviews = await db
      .collection("reviews")
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    res.json({ success: true, data: reviews });
  } catch (error) {
    next(error);
  }
};

export const deleteAdminReview = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Moderation reason is required when removing a review",
      });
    }

    const review = await db.collection("reviews").findOne({ _id: new ObjectId(id) });
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }

    await db.collection("reviews").deleteOne({ _id: new ObjectId(id) });
    await recalculateProductRating(db, review.productId);

    res.json({ success: true, message: "Review removed by administrator" });
  } catch (error) {
    next(error);
  }
};
