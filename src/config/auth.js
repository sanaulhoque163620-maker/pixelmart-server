import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { getDB } from "./db.js";
import dotenv from "dotenv";

dotenv.config();

const db = await getDB();

export const auth = betterAuth({
  database: mongodbAdapter(db),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:5000",
  trustedOrigins: [
    "http://localhost:3000",
    "https://pixelmart-client-xi.vercel.app",
    process.env.CLIENT_URL,
  ].filter(Boolean),
  advanced: {
    defaultCookieAttributes: {
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "placeholder_google_client_id",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "placeholder_google_client_secret",
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "Buyer",
        input: false,
      },
      status: {
        type: "string",
        required: false,
        defaultValue: "Active",
        input: false,
      },
      bio: {
        type: "string",
        required: false,
        defaultValue: "",
      },
      phone: {
        type: "string",
        required: false,
        defaultValue: "",
      },
      isVerifiedSeller: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
      wishlist: {
        type: "string[]",
        required: false,
        defaultValue: [],
        input: false,
      },
    },
  },
});