import SSLCommerzPayment from "sslcommerz-lts";
import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import dotenv from "dotenv";

dotenv.config();

const store_id = process.env.STORE_ID;
const store_passwd = process.env.STORE_PASS;
const is_live = process.env.IS_LIVE === "true";

export const initiatePayment = async (req, res, next) => {
  try {
    const db = getDB();
    const { items, couponCode } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: "Cart is empty" });
    }

    const productIds = items
      .filter((i) => ObjectId.isValid(i.productId))
      .map((i) => new ObjectId(i.productId));

    const dbProducts = await db
      .collection("products")
      .find({ _id: { $in: productIds }, status: "Approved" })
      .toArray();

    if (dbProducts.length === 0) {
      return res.status(400).json({ success: false, message: "No valid products found" });
    }

    let subtotal = 0;
    const orderItems = [];

    for (const dbProd of dbProducts) {
      if (dbProd.sellerId === req.user.id) {
        return res.status(400).json({
          success: false,
          message: `You cannot purchase your own product: ${dbProd.title}`,
        });
      }
      const cartItem = items.find((i) => i.productId === dbProd._id.toString());
      const quantity = Math.max(1, Number(cartItem?.quantity || 1));
      const unitPrice =
        dbProd.discountPrice && dbProd.discountPrice > 0 ? dbProd.discountPrice : dbProd.price;

      subtotal += unitPrice * quantity;
      orderItems.push({
        productId: dbProd._id.toString(),
        title: dbProd.title,
        thumbnail: dbProd.thumbnail,
        price: unitPrice,
        quantity,
        sellerId: dbProd.sellerId,
        sellerName: dbProd.sellerName,
      });
    }

    let discountAmount = 0;
    let appliedCoupon = null;

    if (couponCode && couponCode.trim()) {
      const code = couponCode.trim().toUpperCase();
      const adminDoc = await db.collection("user").findOne({ role: "Admin" });
      const coupons = adminDoc?.coupons || [];
      const coupon = coupons.find((c) => c.code === code && c.isActive);

      if (coupon) {
        const isExpired = coupon.expiryDate && new Date(coupon.expiryDate) < new Date();
        const usedCount = coupon.usedBy?.length || 0;
        const alreadyUsedByUser = coupon.usedBy?.includes(req.user.id);

        if (!isExpired && usedCount < coupon.usageLimit && !alreadyUsedByUser) {
          if (coupon.discountType === "percentage") {
            discountAmount = Number(((subtotal * coupon.discountValue) / 100).toFixed(2));
          } else {
            discountAmount = Math.min(subtotal, Number(coupon.discountValue));
          }
          appliedCoupon = code;
        }
      }
    }

    const finalAmount = Math.max(1, Number((subtotal - discountAmount).toFixed(2)));
    const transactionId = `PM_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

    const orderDoc = {
      buyerId: req.user.id,
      buyerName: req.user.name,
      buyerEmail: req.user.email,
      items: orderItems,
      subtotal: Number(subtotal.toFixed(2)),
      discountAmount,
      couponCode: appliedCoupon,
      finalAmount,
      transactionId,
      paymentGateway: "SSLCommerz",
      paymentStatus: "Pending",
      orderStatus: "Pending",
      gatewayValidation: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const orderResult = await db.collection("orders").insertOne(orderDoc);

    const serverUrl = process.env.BETTER_AUTH_URL || "http://localhost:5000";

    const data = {
      total_amount: finalAmount,
      currency: "BDT",
      tran_id: transactionId,
      success_url: `${serverUrl}/api/payments/ssl-success/${transactionId}`,
      fail_url: `${serverUrl}/api/payments/ssl-fail/${transactionId}`,
      cancel_url: `${serverUrl}/api/payments/ssl-cancel/${transactionId}`,
      ipn_url: `${serverUrl}/api/payments/ssl-ipn`,
      shipping_method: "NO",
      product_name: orderItems.map((i) => i.title).join(", ").slice(0, 200),
      product_category: "Digital Assets",
      product_profile: "non-physical-goods",
      cus_name: req.user.name || "PixelMart Customer",
      cus_email: req.user.email,
      cus_add1: "Dhaka",
      cus_city: "Dhaka",
      cus_postcode: "1200",
      cus_country: "Bangladesh",
      cus_phone: "01700000000",
    };

    const sslcz = new SSLCommerzPayment(store_id, store_passwd, is_live);
    const apiResponse = await sslcz.init(data);

    if (apiResponse?.GatewayPageURL) {
      return res.json({
        success: true,
        gatewayUrl: apiResponse.GatewayPageURL,
        orderId: orderResult.insertedId,
        transactionId,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to initialize payment gateway",
    });
  } catch (error) {
    next(error);
  }
};

export const handleSslSuccess = async (req, res, next) => {
  try {
    const db = getDB();
    const { tranId } = req.params;
    const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

    const order = await db.collection("orders").findOne({ transactionId: tranId });
    if (!order) {
      return res.redirect(`${clientUrl}/payment/failed?tranId=${tranId}`);
    }

    if (order.paymentStatus !== "Paid") {
      await db.collection("orders").updateOne(
        { transactionId: tranId },
        {
          $set: {
            paymentStatus: "Paid",
            orderStatus: "Completed",
            gatewayValidation: {
              val_id: req.body?.val_id || "SANDBOX_VALIDATED",
              card_type: req.body?.card_type || "SSLCommerz Sandbox",
              bank_tran_id: req.body?.bank_tran_id || tranId,
              validatedAt: new Date(),
            },
            updatedAt: new Date(),
          },
        }
      );

      for (const item of order.items) {
        if (ObjectId.isValid(item.productId)) {
          await db.collection("products").updateOne(
            { _id: new ObjectId(item.productId) },
            { $inc: { totalSales: item.quantity } }
          );
        }
      }

      if (order.couponCode) {
        await db.collection("user").updateOne(
          { role: "Admin", "coupons.code": order.couponCode },
          { $addToSet: { "coupons.$.usedBy": order.buyerId } }
        );
      }
    }

    return res.redirect(`${clientUrl}/payment/success?tranId=${tranId}`);
  } catch (error) {
    const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";
    return res.redirect(`${clientUrl}/payment/failed`);
  }
};

export const handleSslFail = async (req, res) => {
  const db = getDB();
  const { tranId } = req.params;
  const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

  await db.collection("orders").updateOne(
    { transactionId: tranId },
    { $set: { paymentStatus: "Failed", orderStatus: "Cancelled", updatedAt: new Date() } }
  );

  return res.redirect(`${clientUrl}/payment/failed?tranId=${tranId}`);
};

export const handleSslCancel = async (req, res) => {
  const db = getDB();
  const { tranId } = req.params;
  const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

  await db.collection("orders").updateOne(
    { transactionId: tranId },
    { $set: { paymentStatus: "Cancelled", orderStatus: "Cancelled", updatedAt: new Date() } }
  );

  return res.redirect(`${clientUrl}/payment/cancelled?tranId=${tranId}`);
};

export const getAllAdminPayments = async (req, res, next) => {
  try {
    const db = getDB();
    const { search = "", status = "" } = req.query;
    const query = {};

    if (status && status !== "All") {
      query.paymentStatus = status;
    }

    if (search.trim()) {
      query.transactionId = { $regex: new RegExp(search.trim(), "i") };
    }

    const payments = await db
      .collection("orders")
      .find(query, {
        projection: {
          transactionId: 1,
          buyerName: 1,
          buyerEmail: 1,
          paymentGateway: 1,
          finalAmount: 1,
          paymentStatus: 1,
          gatewayValidation: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      })
      .sort({ createdAt: -1 })
      .toArray();

    res.json({ success: true, data: payments });
  } catch (error) {
    next(error);
  }
};

export const createCoupon = async (req, res, next) => {
  try {
    const db = getDB();
    const { code, discountType, discountValue, expiryDate, usageLimit } = req.body;

    if (!code || !discountType || !discountValue) {
      return res.status(400).json({ success: false, message: "Coupon details are required" });
    }

    const newCoupon = {
      id: new ObjectId().toString(),
      code: code.trim().toUpperCase(),
      discountType,
      discountValue: Number(discountValue),
      expiryDate: expiryDate ? new Date(expiryDate) : null,
      usageLimit: Number(usageLimit) || 100,
      usedBy: [],
      isActive: true,
      createdAt: new Date(),
    };

    await db.collection("user").updateOne(
      { _id: new ObjectId(req.user.id) },
      { $push: { coupons: newCoupon } }
    );

    res.status(201).json({ success: true, message: "Coupon created", data: newCoupon });
  } catch (error) {
    next(error);
  }
};

export const getCoupons = async (req, res, next) => {
  try {
    const db = getDB();
    const adminDoc = await db.collection("user").findOne({ role: "Admin" });
    res.json({ success: true, data: adminDoc?.coupons || [] });
  } catch (error) {
    next(error);
  }
};

export const validateCoupon = async (req, res, next) => {
  try {
    const db = getDB();
    const { code, subtotal } = req.body;
    const adminDoc = await db.collection("user").findOne({ role: "Admin" });
    const coupons = adminDoc?.coupons || [];
    const coupon = coupons.find((c) => c.code === code?.trim().toUpperCase() && c.isActive);

    if (!coupon) {
      return res.status(404).json({ success: false, message: "Invalid or inactive coupon code" });
    }

    if (coupon.expiryDate && new Date(coupon.expiryDate) < new Date()) {
      return res.status(400).json({ success: false, message: "This coupon has expired" });
    }

    if ((coupon.usedBy?.length || 0) >= coupon.usageLimit) {
      return res.status(400).json({ success: false, message: "Coupon usage limit reached" });
    }

    if (coupon.usedBy?.includes(req.user.id)) {
      return res.status(400).json({ success: false, message: "You have already used this coupon" });
    }

    const discountAmount =
      coupon.discountType === "percentage"
        ? Number(((Number(subtotal) * coupon.discountValue) / 100).toFixed(2))
        : Math.min(Number(subtotal), Number(coupon.discountValue));

    res.json({
      success: true,
      message: "Coupon applied successfully",
      discountAmount,
      code: coupon.code,
    });
  } catch (error) {
    next(error);
  }
};
