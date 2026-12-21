import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// The env file is the app's: apps/web/.env, as Next.js and the scripts read.
config({ path: "../../apps/web/.env" });

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./drizzle",
  // Migrations go over Neon's direct connection where there is one (Vercel
  // sets DATABASE_URL_UNPOOLED), not through its pooler.
  dbCredentials: {
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
});
