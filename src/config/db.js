import dns from "node:dns";
import { MongoClient, ServerApiVersion } from "mongodb";
import dotenv from "dotenv";

dns.setServers(["8.8.8.8", "8.8.4.4"]);
dotenv.config();

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME || "pixelmart";

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: false,
    deprecationErrors: true,
  },
});

let dbInstance = null;

export const connectDB = async () => {
  if (dbInstance) return dbInstance;
  await client.connect();
  dbInstance = client.db(dbName);
  await createIndexes(dbInstance);
  return dbInstance;
};

export const getDB = () => {
  if (!dbInstance) {
    throw new Error("Database not initialized");
  }
  return dbInstance;
};

export const getMongoClient = () => client;

const createIndexes = async (db) => {
  const products = db.collection("products");
  const orders = db.collection("orders");
  const reviews = db.collection("reviews");
  const users = db.collection("user");

  await products.createIndex({ title: "text", shortDescription: "text", tags: "text" });
  await products.createIndex({ status: 1, category: 1, price: 1 });
  await products.createIndex({ status: 1, totalSales: -1 });
  await products.createIndex({ sellerId: 1 });
  await orders.createIndex({ buyerId: 1, createdAt: -1 });
  await orders.createIndex({ transactionId: 1 });
  await reviews.createIndex({ productId: 1, buyerId: 1 });
  await users.createIndex({ email: 1 }, { unique: true });
};