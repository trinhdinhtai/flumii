import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins/email-otp";
import { lastLoginMethod } from "better-auth/plugins";
import * as schema from "@flumii/db/schema";
import {
  LAST_SIGN_IN_COOKIE,
  SIGN_IN_EMAIL_MINUTES,
  SIGN_IN_LINK_PATH,
} from "@/lib/sign-in-request";
import { signInEmail } from "@/lib/sign-in-email";
import { db } from "./db";
import { sendEmail } from "./email";
import { sealSignInLink } from "./sign-in-link";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh once a day
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      prompt: "select_account",
    },
  },
  plugins: [
    // The sign-in email holds only a link. The link carries the code: in the
    // browser that asked it signs in at once, anywhere else it shows the code
    // to type where the Learner started (see /dang-nhap/xac-nhan).
    emailOTP({
      expiresIn: SIGN_IN_EMAIL_MINUTES * 60,
      allowedAttempts: 3,
      // Encrypted, not hashed, so the link's page can check its code is
      // still the live one.
      storeOTP: "encrypted",
      sendVerificationOTP: async ({ email, otp, type }, ctx) => {
        if (type !== "sign-in" || !ctx) return;
        const token = await sealSignInLink(ctx.context.secretConfig, { email, otp });
        const url = new URL(SIGN_IN_LINK_PATH, ctx.context.baseURL);
        url.searchParams.set("t", token);
        await sendEmail({ to: email, ...signInEmail(url) });
      },
    }),
    // /dang-nhap puts the way the Learner last signed in first.
    lastLoginMethod({ cookieName: LAST_SIGN_IN_COOKIE }),
    nextCookies(), // must stay last
  ],
});
