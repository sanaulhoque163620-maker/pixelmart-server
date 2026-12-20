import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { connectDB } from "./db.js";
import dotenv from "dotenv";

dotenv.config();

const db = await connectDB();

export const auth = betterAuth({
  database: mongodbAdapter(db),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: [process.env.CLIENT_URL],
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "Buyer",
        input: false,
      },
      status: {
        type: "string",
        defaultValue: "active",
        input: false,
      },
      phone: {
        type: "string",
        defaultValue: "",
      },
      bio: {
        type: "string",
        defaultValue: "",
      },
      wishlist: {
        type: "string",
        defaultValue: "[]",
      },
      isVerifiedSeller: {
        type: "boolean",
        defaultValue: false,
        input: false,
      },
    },
  },
});
