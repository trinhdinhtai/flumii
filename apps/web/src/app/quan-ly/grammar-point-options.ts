import { GRAMMAR_POINTS, grammarPointName, slugify } from "@flumii/core";

/** The Grammar Points of the catalogue to choose from, by their codes. */
export const GRAMMAR_POINT_CODES: string[] = GRAMMAR_POINTS.map(({ code }) => code);

/** What the Grammar Point `code` shows as. */
export const grammarPointLabel = (code: string) => grammarPointName(code) ?? code;

/** Whether the Grammar Point `code` is found by `query`, without its accents too: "bi dong" finds "Câu bị động". */
export const matchesGrammarPoint = (code: string, query: string) =>
  slugify(grammarPointLabel(code)).includes(slugify(query));
