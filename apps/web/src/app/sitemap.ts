import { connection } from "next/server";
import { SITE_ORIGIN, sitemapFor } from "@/lib/search-engines";
import { core } from "@/server/core";

export default async function sitemap() {
  // Lessons are published and hidden at any time, so read on every request, not while the app is built.
  await connection();
  return sitemapFor(await core.grammarPathForVisitors(), SITE_ORIGIN);
}
