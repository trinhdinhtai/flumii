import { plainApostrophes } from "./dictation-text";

/**
 * Whether two English texts say the same, whatever a grammar exercise does
 * not test: letter case, commas, punctuation ending a sentence, extra
 * spaces, the kind of quote marks, and contractions, as "weren't" and
 * "were not" (GLOSSARY.md, Grammar Exercise).
 */

/** Contractions that do not split into the words they stand for. */
const IRREGULAR: [RegExp, string][] = [
  [/\bcan't\b/g, "can not"],
  [/\bcannot\b/g, "can not"],
  [/\bwon't\b/g, "will not"],
  [/\bshan't\b/g, "shall not"],
  [/\blet's\b/g, "let us"],
];

/** The endings that contract a word, each as the word it stands for; 's and 'd, which stand for several, only split off. */
const ENDINGS: [RegExp, string][] = [
  [/n't\b/g, " not"],
  [/'m\b/g, " am"],
  [/'re\b/g, " are"],
  [/'ve\b/g, " have"],
  [/'ll\b/g, " will"],
  [/'s\b/g, " 's"],
  [/'d\b/g, " 'd"],
];

/** What an ending that stands for several words may be; 's is also the possessive, which stays 's. */
const READINGS: Record<string, readonly string[]> = {
  "'s": ["is", "has"],
  "'d": ["had", "would"],
};

/** The words of `text`, its contractions written in full but for 's and 'd, a word each. */
function wordsOf(text: string): string[] {
  let plain = plainApostrophes(text.normalize("NFC").toLowerCase())
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/(?<=\d),(?=\d)/g, "")
    .replace(/,/g, " ")
    .replace(/[.!?;:…]+(?=["']?(?:\s|$))/g, "");
  for (const [short, full] of [...IRREGULAR, ...ENDINGS]) plain = plain.replace(short, full);
  return plain.split(/\s+/).filter(Boolean);
}

/** Whether every word of `a` goes with the one at its place in `b`. */
function wordByWord(a: string, b: string, alike: (a: string, b: string) => boolean): boolean {
  const [left, right] = [wordsOf(a), wordsOf(b)];
  return left.length > 0 && left.length === right.length && left.every((word, i) => alike(word, right[i]));
}

/** Whether `word` can be read as `other`: 's as "is", but not "is" as 's. */
function readsAs(word: string, other: string): boolean {
  return word === other || (READINGS[word]?.includes(other) ?? false);
}

/**
 * Whether `a` and `b` are one sentence, or one answer. What a contraction
 * may stand for goes with it, as "she's" with "she is" and "she has", yet
 * those two are not one. False when either has no words.
 */
export function sentencesMatch(a: string, b: string): boolean {
  return wordByWord(a, b, (left, right) => readsAs(left, right) || readsAs(right, left));
}

/** Whether every sentence that matches `b` also matches `a`: "she's" covers "she is", which does not cover it. */
export function sentenceCovers(a: string, b: string): boolean {
  return wordByWord(a, b, readsAs);
}
