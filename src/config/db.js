import { MongoClient, ServerApiVersion } from "mongodb";
import dotenv from "dotenv";

dotenv.config();

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME || "pixelmartDB";

let client;
let dbInstance;
let connectingPromise = null;

export const connectDB = async () => {
  if (dbInstance) return dbInstance;
  if (connectingPromise) return connectingPromise;

  connectingPromise = (async () => {
    client = new MongoClient(uri, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: false,
        deprecationErrors: true,
      },
    });

    await client.connect();
    dbInstance = client.db(dbName);
    await createIndexes(dbInstance);
    return dbInstance;
  })();

  return connectingPromise;
};

export const getDB = async () => {
  if (!dbInstance) {
    return await connectDB();
  }
  return dbInstance;
};

const createIndexes = async (db) => {
  try {
    await db.collection("products").createIndex(
      { title: "text", shortDescription: "text", sellerName: "text", tags: "text" },
      { name: "product_text_search" }
    );
    await db.collection("products").createIndex({ category: 1, status: 1, price: 1 });
    await db.collection("products").createIndex({ sellerId: 1, createdAt: -1 });
    await db.collection("orders").createIndex({ buyerId: 1, createdAt: -1 });
    await db.collection("orders").createIndex({ "items.sellerId": 1, paymentStatus: 1 });
    await db.collection("reviews").createIndex({ productId: 1, createdAt: -1 });
    await db.collection("user").createIndex({ email: 1 }, { unique: true });
    await db.collection("user").createIndex({ role: 1, status: 1 });
  } catch (err) {
    console.warn("Index creation warning:", err.message);
  }
};