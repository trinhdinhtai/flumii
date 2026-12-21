import { sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

/** Each plain letter and the Vietnamese letters that fold to it. */
const VARIANTS: Record<string, string> = {
  a: "àáảãạăằắẳẵặâầấẩẫậ",
  d: "đ",
  e: "èéẻẽẹêềếểễệ",
  i: "ìíỉĩị",
  o: "òóỏõọôồốổỗộơờớởỡợ",
  u: "ùúủũụưừứửữự",
  y: "ỳýỷỹỵ",
};

/** The combining marks of a decomposed name, which folding drops. */
const MARKS = "̛̣̀́̂̃̆̉";

// translate() pairs FROM and TO by position, and drops the characters of
// FROM past the end of TO: the marks go last.
let from = "";
let to = "";
for (const [plain, letters] of Object.entries(VARIANTS)) {
  for (const letter of letters + letters.toUpperCase()) {
    from += letter;
    to += plain;
  }
}
from += MARKS;
const FOLD = new Map([...to].map((plain, i) => [[...from][i], plain]));

/**
 * `text` as a name search compares it: Vietnamese letters without their
 * accents (đ as d) and in lower case, as foldedSql folds a column.
 */
export function foldName(text: string): string {
  return [...text]
    .filter((c) => !MARKS.includes(c))
    .map((c) => FOLD.get(c) ?? c)
    .join("")
    .toLowerCase();
}

/**
 * `column` folded in SQL as foldName folds text. Plain SQL functions, so
 * Postgres and PGlite agree, and computed when asked, so it follows a
 * name that changes.
 */
export function foldedSql(column: AnyPgColumn): SQL<string> {
  return sql<string>`lower(translate(${column}, ${from}, ${to}))`;
}
