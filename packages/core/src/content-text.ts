import { like, or, eq } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import type { Db } from ".";

/** Thrown when a Course or Curated Deck title is empty or only spaces. */
export class BlankTitleError extends Error {
  constructor() {
    super("A title is needed");
    this.name = "BlankTitleError";
  }
}

/** The most characters a Definition may have, in each language. */
export const DEFINITION_MAX_LENGTH = 200;

/** `text` in NFC form, trimmed, with runs of spaces collapsed. */
export function tidyLine(text: string): string {
  return text.normalize("NFC").trim().replace(/\s+/g, " ");
}

/** A title tidied as by tidyLine. Throws BlankTitleError when nothing is left. */
export function tidyTitle(title: string): string {
  const tidied = tidyLine(title);
  if (!tidied) throw new BlankTitleError();
  return tidied;
}

/**
 * Slugs the app's own pages use next to a Course's or Deck's slug, such as
 * /tu-vung/so-tay or /tu-vung/on-tap beside /tu-vung/[khoa-hoc], so no
 * Course or Deck may take them. cua-toi, the old path of /tu-vung/so-tay,
 * and tu-dien, where Từ điển was, stay taken for their redirects.
 * /ngu-phap/on-cau-sai, /ngu-phap/on-tap-tron and /ngu-phap/kiem-tra-dau-vao
 * are beside /ngu-phap/[bai]; a page there that is not named here is taken for a
 * lesson, open to Visitors.
 */
export const RESERVED_SLUGS = new Set([
  "moi",
  "so-tay",
  "tu-dien",
  "cua-toi",
  "on-tap",
  "on-cau-sai",
  "on-tap-tron",
  "kiem-tra-dau-vao",
]);

/**
 * `text` as an unaccented slug of lowercase letters, digits and dashes, as
 * Vietnamese URL paths are written: "Họp hành & Đàm phán" is
 * "hop-hanh-dam-phan".
 */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

/**
 * A slug made from `title` that no row of `table` has in `column` yet:
 * the slugified title, or it followed by -2, -3… `fallback` stands in for
 * a title with no letters or digits.
 */
export async function freeSlug(
  db: Db,
  table: PgTable,
  column: PgColumn,
  title: string,
  fallback: string,
): Promise<string> {
  const base = slugify(title) || fallback;
  const rows = await db
    .select({ slug: column })
    .from(table)
    .where(or(eq(column, base), like(column, `${base}-%`)));
  const taken = new Set(rows.map((r) => r.slug as string));
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!taken.has(slug) && !RESERVED_SLUGS.has(slug)) return slug;
  }
}
