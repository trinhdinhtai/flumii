/**
 * How many words `text` has: the runs between spaces and line breaks that
 * hold a letter or a digit, so "don't", "well-known" and "3.5" are one word
 * each and a dash or "..." standing alone is none. The page counting as
 * the Learner types and the core checking a Writing both use it, so the
 * two never disagree. Imports nothing, so it runs in the browser too.
 */
export function countWords(text: string): number {
  let count = 0;
  for (const run of text.split(/\s+/)) {
    if (/[\p{L}\p{N}]/u.test(run)) count += 1;
  }
  return count;
}
