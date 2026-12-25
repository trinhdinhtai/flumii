import { plainApostrophes } from "./dictation-text";
import { pressedText, writtenPart } from "./pressed-text";

/** Ends a sentence, whatever closes after it, as in “Really?”. */
const SENTENCE_END = /[.!?…:][^\p{L}\p{N}]*$/u;

/**
 * Has a full stop of its own, and a name most often after it: "Dr.", "J.",
 * "U.S."; but not "I." or "p.m.", which a sentence ends with.
 */
const ABBREVIATION = /^[^\p{L}]*(?!(?:i|[ap]\.m)\.$)(?:mr|mrs|ms|dr|prof|st|(?:\p{L}\.)*\p{L})\.$/iu;

/** Whether a sentence ends with `word`, and not only an abbreviation does. */
export function endsSentence(word: string): boolean {
  return SENTENCE_END.test(word) && !ABBREVIATION.test(word);
}

/** Whether a sentence starts at the `at`-th of the `words` of a line, one quoted within another too. */
function startsSentence(words: string[], at: number): boolean {
  // A dash or a quotation mark by itself is no word.
  const before = words.slice(0, at).findLast((word) => /[\p{L}\p{N}]/u.test(word));
  if (before === undefined) return true;
  if (SENTENCE_END.test(before)) return endsSentence(before);
  return before.endsWith(",") && /^["“‘']/u.test(words[at]);
}

/**
 * The term to add for `part`, as lookUpPressedWord gives it, of the `at`-th
 * of the `words` of a line: as written there, but in lower case when its
 * capital may only be from starting a sentence.
 */
export function newWordTerm(words: string[], at: number, part: string): string {
  if (part === "i") return "I";
  const term = plainApostrophes(writtenPart(words[at], part));
  const leads = pressedText(words[at]).startsWith(part);
  // A capital further in is the word's own, as in "NASA".
  const ownCapital = /\p{Lu}/u.test(term.slice(1));
  return leads && !ownCapital && startsSentence(words, at) ? term.toLowerCase() : term;
}
