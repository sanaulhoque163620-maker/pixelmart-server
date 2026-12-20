import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

export const createProduct = async (req, res, next) => {
  try {
    const db = getDB();
    const {
      title,
      category,
      shortDescription,
      fullDescription,
      thumbnail,
      previewImages,
      fileKey,
      fileName,
      price,
      discountPrice,
      tags,
      fileType,
      fileSize,
    } = req.body;

    if (!title || !category || !shortDescription || !fullDescription || !thumbnail || !fileKey || !price || !fileType || !fileSize) {
      return res.status(400).json({
        success: false,
        message: "All required product fields must be provided",
      });
    }

    const numericPrice = Number(price);
    const numericDiscount = discountPrice ? Number(discountPrice) : null;

    if (numericDiscount !== null && numericDiscount >= numericPrice) {
      return res.status(400).json({
        success: false,
        message: "Discount price must be less than regular price",
      });
    }

    const parsedTags = Array.isArray(tags)
      ? tags
      : typeof tags === "string"
      ? tags.split(",").map((t) => t.trim()).filter(Boolean)
      : [];

    const product = {
      title,
      category,
      shortDescription,
      fullDescription,
      thumbnail,
      previewImages: Array.isArray(previewImages) ? previewImages : [],
      fileKey,
      fileName: fileName || "digital-asset.zip",
      price: numericPrice,
      discountPrice: numericDiscount,
      tags: parsedTags,
      fileType,
      fileSize,
      sellerId: req.user.id,
      sellerName: req.user.name,
      sellerEmail: req.user.email,
      status: "Pending",
      rejectionReason: "",
      totalSales: 0,
      averageRating: 0,
      reviewCount: 0,
      updateLog: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await db.collection("products").insertOne(product);
    const { fileKey: _, ...safeProduct } = product;

    res.status(201).json({
      success: true,
      message: "Product submitted for Admin approval",
      data: { _id: result.insertedId, ...safeProduct },
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicProducts = async (req, res, next) => {
  try {
    const db = getDB();
    const {
      search = "",
      category = "",
      minPrice = "",
      maxPrice = "",
      rating = "",
      fileType = "",
      sort = "newest",
      page = 1,
      limit = 9,
    } = req.query;

    const query = { status: "Approved" };

    if (search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { title: regex },
        { shortDescription: regex },
        { fullDescription: regex },
        { sellerName: regex },
        { category: regex },
        { tags: { $in: [regex] } },
      ];
    }

    if (category && category !== "All") {
      query.category = category;
    }

    if (fileType && fileType !== "All") {
      query.fileType = { $regex: new RegExp(`^${fileType.trim()}$`, "i") };
    }

    if (rating) {
      query.averageRating = { $gte: Number(rating) };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.max(1, parseInt(limit, 10) || 9);
    const skip = (pageNum - 1) * pageSize;

    const pipeline = [
      { $match: query },
      {
        $addFields: {
          effectivePrice: {
            $cond: {
              if: { $and: [{ $ne: ["$discountPrice", null] }, { $gt: ["$discountPrice", 0] }] },
              then: "$discountPrice",
              else: "$price",
            },
          },
        },
      },
    ];

    const priceMatch = {};
    if (minPrice !== "" && !isNaN(Number(minPrice))) {
      priceMatch.$gte = Number(minPrice);
    }
    if (maxPrice !== "" && !isNaN(Number(maxPrice))) {
      priceMatch.$lte = Number(maxPrice);
    }
    if (Object.keys(priceMatch).length > 0) {
      pipeline.push({ $match: { effectivePrice: priceMatch } });
    }

    let sortStage = { createdAt: -1 };
    if (sort === "price_asc") sortStage = { effectivePrice: 1 };
    else if (sort === "price_desc") sortStage = { effectivePrice: -1 };
    else if (sort === "best_selling") sortStage = { totalSales: -1, createdAt: -1 };
    else if (sort === "newest") sortStage = { createdAt: -1 };

    pipeline.push(
      { $project: { fileKey: 0 } },
      {
        $facet: {
          metadata: [{ $count: "total" }],
          data: [{ $sort: sortStage }, { $skip: skip }, { $limit: pageSize }],
        },
      }
    );

    const result = await db.collection("products").aggregate(pipeline).toArray();
    const total = result[0]?.metadata[0]?.total || 0;
    const products = result[0]?.data || [];

    res.json({
      success: true,
      data: products,
      pagination: {
        total,
        page: pageNum,
        limit: pageSize,
        totalPages: Math.ceil(total / pageSize) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getFeaturedProducts = async (req, res, next) => {
  try {
    const db = getDB();
    const products = await db
      .collection("products")
      .find({ status: "Approved" }, { projection: { fileKey: 0 } })
      .sort({ createdAt: -1 })
      .limit(6)
      .toArray();

    res.json({ success: true, data: products });
  } catch (error) {
    next(error);
  }
};

export const getTrendingProducts = async (req, res, next) => {
  try {
    const db = getDB();
    const products = await db
      .collection("products")
      .find({ status: "Approved" }, { projection: { fileKey: 0 } })
      .sort({ totalSales: -1, averageRating: -1 })
      .limit(6)
      .toArray();

    res.json({ success: true, data: products });
  } catch (error) {
    next(error);
  }
};

export const getProductById = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID" });
    }

    const product = await db
      .collection("products")
      .findOne({ _id: new ObjectId(id) }, { projection: { fileKey: 0 } });

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    res.json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
};

export const getSellerProducts = async (req, res, next) => {
  try {
    const db = getDB();
    const products = await db
      .collection("products")
      .find({ sellerId: req.user.id }, { projection: { fileKey: 0 } })
      .sort({ createdAt: -1 })
      .toArray();

    res.json({ success: true, data: products });
  } catch (error) {
    next(error);
  }
};

export const updateSellerProduct = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID" });
    }

    const product = await db.collection("products").findOne({ _id: new ObjectId(id) });
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    if (product.sellerId !== req.user.id) {
      return res.status(403).json({ success: false, message: "You do not own this product" });
    }

    const {
      title,
      category,
      shortDescription,
      fullDescription,
      thumbnail,
      previewImages,
      fileKey,
      fileName,
      price,
      discountPrice,
      tags,
      fileType,
      fileSize,
      updateNote,
    } = req.body;

    const updateFields = { updatedAt: new Date() };
    let needsReapproval = false;

    if (title && title !== product.title) {
      updateFields.title = title;
      needsReapproval = true;
    }
    if (category) updateFields.category = category;
    if (shortDescription) updateFields.shortDescription = shortDescription;
    if (fullDescription && fullDescription !== product.fullDescription) {
      updateFields.fullDescription = fullDescription;
      needsReapproval = true;
    }
    if (thumbnail) updateFields.thumbnail = thumbnail;
    if (previewImages) updateFields.previewImages = previewImages;
    if (fileKey) {
      updateFields.fileKey = fileKey;
      needsReapproval = true;
    }
    if (fileName) updateFields.fileName = fileName;
    if (price !== undefined) updateFields.price = Number(price);
    if (discountPrice !== undefined) {
      updateFields.discountPrice = discountPrice ? Number(discountPrice) : null;
    }
    if (tags !== undefined) {
      updateFields.tags = Array.isArray(tags)
        ? tags
        : tags.split(",").map((t) => t.trim()).filter(Boolean);
    }
    if (fileType) updateFields.fileType = fileType;
    if (fileSize) updateFields.fileSize = fileSize;

    if (needsReapproval) {
      updateFields.status = "Pending";
      updateFields.rejectionReason = "";
    }

    const updateQuery = { $set: updateFields };
    if (updateNote && updateNote.trim()) {
      updateQuery.$push = {
        updateLog: {
          note: updateNote.trim(),
          updatedAt: new Date(),
        },
      };
    }

    await db.collection("products").updateOne({ _id: new ObjectId(id) }, updateQuery);

    res.json({
      success: true,
      message: needsReapproval
        ? "Product updated and submitted for re-approval"
        : "Product updated successfully",
    });
  } catch (error) {
    next(error);
  }
};

export const deleteSellerProduct = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID" });
    }

    const product = await db.collection("products").findOne({ _id: new ObjectId(id) });
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    if (product.sellerId !== req.user.id) {
      return res.status(403).json({ success: false, message: "You do not own this product" });
    }

    await db.collection("products").deleteOne({ _id: new ObjectId(id) });
    res.json({ success: true, message: "Product deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const getAllAdminProducts = async (req, res, next) => {
  try {
    const db = getDB();
    const { status = "", page = 1, limit = 15 } = req.query;
    const query = {};
    if (status && status !== "All") {
      query.status = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.max(1, parseInt(limit, 10) || 15);
    const skip = (pageNum - 1) * pageSize;

    const total = await db.collection("products").countDocuments(query);
    const products = await db
      .collection("products")
      .find(query, { projection: { fileKey: 0 } })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .toArray();

    res.json({
      success: true,
      data: products,
      pagination: {
        total,
        page: pageNum,
        limit: pageSize,
        totalPages: Math.ceil(total / pageSize) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateAdminProductStatus = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { status, rejectionReason } = req.body;

    if (!["Approved", "Rejected", "Archived", "Pending"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid product status" });
    }

    if (status === "Rejected" && (!rejectionReason || !rejectionReason.trim())) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required when rejecting a product",
      });
    }

    await db.collection("products").updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status,
          rejectionReason: status === "Rejected" ? rejectionReason.trim() : "",
          updatedAt: new Date(),
        },
      }
    );

    res.json({ success: true, message: `Product marked as ${status}` });
  } catch (error) {
    next(error);
  }
};

export const deleteAdminProduct = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    await db.collection("products").deleteOne({ _id: new ObjectId(id) });
    res.json({ success: true, message: "Product permanently deleted" });
  } catch (error) {
    next(error);
  }
};
