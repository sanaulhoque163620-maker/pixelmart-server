import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

export const getBuyerOrders = async (req, res, next) => {
  try {
    const db = getDB();
    const orders = await db
      .collection("orders")
      .find({ buyerId: req.user.id })
      .sort({ createdAt: -1 })
      .toArray();

    res.json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
};

export const getSecureDownloadInfo = async (req, res, next) => {
  try {
    const db = getDB();
    const { productId } = req.params;

    const paidOrder = await db.collection("orders").findOne({
      buyerId: req.user.id,
      paymentStatus: "Paid",
      "items.productId": productId,
    });

    if (!paidOrder) {
      return res.status(403).json({
        success: false,
        message: "You must purchase this product before downloading",
      });
    }

    const product = await db
      .collection("products")
      .findOne({ _id: new ObjectId(productId) });

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    await db.collection("orders").updateOne(
      { _id: paidOrder._id },
      { $set: { lastDownloadedAt: new Date() } }
    );

    res.json({
      success: true,
      data: {
        title: product.title,
        fileName: product.fileName,
        fileUrl: product.fileKey,
        fileType: product.fileType,
        fileSize: product.fileSize,
        updateLog: product.updateLog || [],
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getBuyerDashboardStats = async (req, res, next) => {
  try {
    const db = getDB();
    const buyerId = req.user.id;

    const orderStats = await db
      .collection("orders")
      .aggregate([
        { $match: { buyerId, paymentStatus: "Paid" } },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            totalSpent: { $sum: "$finalAmount" },
            totalItems: { $sum: { $size: "$items" } },
          },
        },
      ])
      .toArray();

    const totalReviews = await db.collection("reviews").countDocuments({ buyerId });
    const recentOrders = await db
      .collection("orders")
      .find({ buyerId, paymentStatus: "Paid" })
      .sort({ createdAt: -1 })
      .limit(5)
      .toArray();

    const purchasedIds = [];
    recentOrders.forEach((order) => {
      order.items.forEach((item) => {
        if (ObjectId.isValid(item.productId)) {
          purchasedIds.push(new ObjectId(item.productId));
        }
      });
    });

    const recentProducts = await db
      .collection("products")
      .find(
        { _id: { $in: purchasedIds } },
        { projection: { title: 1, thumbnail: 1, fileType: 1, fileSize: 1, updateLog: 1, updatedAt: 1 } }
      )
      .toArray();

    res.json({
      success: true,
      data: {
        totalPurchases: orderStats[0]?.totalOrders || 0,
        totalSpent: orderStats[0]?.totalSpent || 0,
        downloadableProducts: orderStats[0]?.totalItems || 0,
        totalReviews,
        recentOrders,
        recentProducts,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getSellerSalesAndEarnings = async (req, res, next) => {
  try {
    const db = getDB();
    const sellerId = req.user.id;

    const salesItems = await db
      .collection("orders")
      .aggregate([
        { $match: { paymentStatus: "Paid" } },
        { $unwind: "$items" },
        { $match: { "items.sellerId": sellerId } },
        {
          $project: {
            orderId: { $toString: "$_id" },
            transactionId: 1,
            purchaseDate: "$createdAt",
            buyerName: 1,
            productId: "$items.productId",
            productTitle: "$items.title",
            quantity: "$items.quantity",
            grossSale: { $multiply: ["$items.price", "$items.quantity"] },
            commission: {
              $round: [{ $multiply: ["$items.price", "$items.quantity", 0.1] }, 2],
            },
            netEarnings: {
              $round: [{ $multiply: ["$items.price", "$items.quantity", 0.9] }, 2],
            },
          },
        },
        { $sort: { purchaseDate: -1 } },
      ])
      .toArray();

    const summary = salesItems.reduce(
      (acc, item) => {
        acc.totalGrossSales += item.grossSale;
        acc.totalCommission += item.commission;
        acc.totalNetEarnings += item.netEarnings;
        acc.totalUnitsSold += item.quantity;
        return acc;
      },
      { totalGrossSales: 0, totalCommission: 0, totalNetEarnings: 0, totalUnitsSold: 0 }
    );

    res.json({
      success: true,
      summary: {
        totalGrossSales: Number(summary.totalGrossSales.toFixed(2)),
        totalCommission: Number(summary.totalCommission.toFixed(2)),
        totalNetEarnings: Number(summary.totalNetEarnings.toFixed(2)),
        totalUnitsSold: summary.totalUnitsSold,
      },
      data: salesItems,
    });
  } catch (error) {
    next(error);
  }
};

export const getSellerDashboardStats = async (req, res, next) => {
  try {
    const db = getDB();
    const sellerId = req.user.id;

    const productCounts = await db
      .collection("products")
      .aggregate([
        { $match: { sellerId } },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ])
      .toArray();

    const counts = { total: 0, Approved: 0, Pending: 0, Rejected: 0 };
    productCounts.forEach((p) => {
      counts[p._id] = p.count;
      counts.total += p.count;
    });

    const ratingAgg = await db
      .collection("products")
      .aggregate([
        { $match: { sellerId, reviewCount: { $gt: 0 } } },
        { $group: { _id: null, avgRating: { $avg: "$averageRating" } } },
      ])
      .toArray();

    const monthlyStats = await db
      .collection("orders")
      .aggregate([
        { $match: { paymentStatus: "Paid" } },
        { $unwind: "$items" },
        { $match: { "items.sellerId": sellerId } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            salesCount: { $sum: "$items.quantity" },
            grossSales: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
            netEarnings: {
              $sum: { $multiply: ["$items.price", "$items.quantity", 0.9] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray();

    const bestSelling = await db
      .collection("products")
      .find({ sellerId }, { projection: { title: 1, thumbnail: 1, price: 1, totalSales: 1, averageRating: 1, status: 1 } })
      .sort({ totalSales: -1 })
      .limit(5)
      .toArray();

    const totalSalesCount = monthlyStats.reduce((sum, m) => sum + m.salesCount, 0);
    const totalEstimatedEarnings = monthlyStats.reduce((sum, m) => sum + m.netEarnings, 0);

    res.json({
      success: true,
      data: {
        totalProducts: counts.total,
        approvedProducts: counts.Approved,
        pendingProducts: counts.Pending,
        rejectedProducts: counts.Rejected,
        totalSales: totalSalesCount,
        estimatedEarnings: Number(totalEstimatedEarnings.toFixed(2)),
        averageRating: Number((ratingAgg[0]?.avgRating || 0).toFixed(1)),
        monthlyStats: monthlyStats.map((m) => ({
          month: m._id,
          sales: m.salesCount,
          earnings: Number(m.netEarnings.toFixed(2)),
        })),
        bestSelling,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminDashboardStats = async (req, res, next) => {
  try {
    const db = getDB();

    const userRoleCounts = await db
      .collection("user")
      .aggregate([
        {
          $group: {
            _id: "$role",
            count: { $sum: 1 },
          },
        },
      ])
      .toArray();

    let totalUsers = 0;
    let totalSellers = 0;
    let totalBuyers = 0;
    userRoleCounts.forEach((r) => {
      totalUsers += r.count;
      if (r._id === "Seller") totalSellers = r.count;
      if (r._id === "Buyer") totalBuyers = r.count;
    });

    const totalProducts = await db.collection("products").countDocuments({});
    const pendingApprovals = await db.collection("products").countDocuments({ status: "Pending" });
    const totalOrders = await db.collection("orders").countDocuments({});

    const revenueAgg = await db
      .collection("orders")
      .aggregate([
        { $match: { paymentStatus: "Paid" } },
        { $group: { _id: null, grossRevenue: { $sum: "$finalAmount" } } },
      ])
      .toArray();

    const monthlyRevenue = await db
      .collection("orders")
      .aggregate([
        { $match: { paymentStatus: "Paid" } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            orders: { $sum: 1 },
            revenue: { $sum: "$finalAmount" },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray();

    const categoryDistribution = await db
      .collection("products")
      .aggregate([
        {
          $group: {
            _id: "$category",
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ])
      .toArray();

    const userRegistrations = await db
      .collection("user")
      .aggregate([
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            users: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray();

    res.json({
      success: true,
      data: {
        totalUsers,
        totalSellers,
        totalBuyers,
        totalProducts,
        pendingApprovals,
        totalOrders,
        verifiedGrossRevenue: Number((revenueAgg[0]?.grossRevenue || 0).toFixed(2)),
        monthlyRevenue: monthlyRevenue.map((m) => ({
          month: m._id,
          orders: m.orders,
          revenue: Number(m.revenue.toFixed(2)),
        })),
        categoryDistribution: categoryDistribution.map((c) => ({
          name: c._id || "Other",
          value: c.count,
        })),
        userRegistrations: userRegistrations.map((u) => ({
          month: u._id || "Recent",
          users: u.users,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAllAdminOrders = async (req, res, next) => {
  try {
    const db = getDB();
    const { search = "", status = "" } = req.query;
    const query = {};

    if (status && status !== "All") {
      query.orderStatus = status;
    }

    if (search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      const orConditions = [{ buyerEmail: regex }, { transactionId: regex }];
      if (ObjectId.isValid(search.trim())) {
        orConditions.push({ _id: new ObjectId(search.trim()) });
      }
      query.$or = orConditions;
    }

    const orders = await db
      .collection("orders")
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();

    res.json({ success: true, data: orders });
  } catch (error) {
    next(error);
  }
};

export const updateAdminOrderStatus = async (req, res, next) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { orderStatus } = req.body;

    if (!["Processing", "Completed", "Cancelled"].includes(orderStatus)) {
      return res.status(400).json({ success: false, message: "Invalid order status" });
    }

    await db.collection("orders").updateOne(
      { _id: new ObjectId(id) },
      { $set: { orderStatus, updatedAt: new Date() } }
    );

    res.json({ success: true, message: `Order status updated to ${orderStatus}` });
  } catch (error) {
    next(error);
  }
};
