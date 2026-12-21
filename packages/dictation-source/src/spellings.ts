import { dictationWords } from "@flumii/core/dictation-text";

export type AcceptedSpelling = { phrase: string; spelling: string };

/** `text` without quotes and the punctuation that ends a word, as "£200" for "£200." and "200 pounds" for "200. pounds". */
function bare(text: string): string {
  return text
    .replaceAll('"', "")
    .replace(/[.,!?;:…]+(?=\s|$)/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A source line's alternatives as Accepted Spellings: each alternative of
 * a word or phrase, unless Dictation already takes it as the same words,
 * as "two day" for "two-day".
 */
export function acceptedSpellingsFrom(solution: string[][]): AcceptedSpelling[] {
  const spellings: AcceptedSpelling[] = [];
  for (const [first, ...alternatives] of solution) {
    if (first === undefined || alternatives.length === 0) continue;
    const phrase = bare(first);
    const seen = new Set([dictationWords(phrase).join(" ")]);
    for (const alternative of alternatives) {
      const spelling = bare(alternative);
      const words = dictationWords(spelling).join(" ");
      if (!words || seen.has(words)) continue;
      seen.add(words);
      if (!spellings.some((s) => s.phrase === phrase && s.spelling === spelling)) spellings.push({ phrase, spelling });
    }
  }
  return spellings;
}
