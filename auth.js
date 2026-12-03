import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import client, { db } from "./db.js";

// Prod ar local frontend origin allow kora
const trustedOrigins = [
  "http://localhost:3000",
  ...(process.env.CLIENT_URL ? [process.env.CLIENT_URL] : []),
];

// Google credentials thakle OAuth provider enable hobe
const socialProviders =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        },
      }
    : undefined;

// HTTPS prod e cross-site Vercel cookie allow kora
const isHttpsProduction =
  process.env.BETTER_AUTH_URL?.startsWith("https://") ?? false;

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,

  // Allow requests from Next.js frontend
  trustedOrigins,

  // MongoDB Database
  database: mongodbAdapter(db, {
    client,
  }),

  // Email and Password Authentication
  emailAndPassword: {
    enabled: true,
  },

  ...(socialProviders ? { socialProviders } : {}),

  // Email verification off thakay same email er Google account link allow kora
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
      requireLocalEmailVerified: false,
    },
  },

  ...(isHttpsProduction
    ? {
        advanced: {
          useSecureCookies: true,
          defaultCookieAttributes: {
            sameSite: "none",
            secure: true,
          },
        },
      }
    : {}),

  // Token verify korar jonno JWT plugin
  plugins: [jwt()],
});
