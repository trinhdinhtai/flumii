import { bareWord } from "@flumii/core/pressed-text";
import { endsSentence, newWordTerm } from "@flumii/core/new-word-term";

/** The longest sentence to take, in characters: beyond it is a page that ends none. */
const MAX_LENGTH = 500;

/** `text` on one line, without the places marked in it where a word may break. */
const oneLine = (text: string) => text.replace(/[\u00AD\u200B]/g, "").trim().replace(/\s+/g, " ");

/** Where the sentences of `line` start, and where the last ends. */
function sentenceBounds(line: string): number[] {
  const bounds = [0];
  for (const { index, segment } of new Intl.Segmenter("en", { granularity: "sentence" }).segment(line)) {
    // The segmenter also stops after "Dr.".
    if (endsSentence(segment.trim().split(/\s/).at(-1)!)) bounds.push(index + segment.length);
  }
  return bounds.at(-1) === line.length ? bounds : [...bounds, line.length];
}

/**
 * The sentence of `text` that the characters [from, to) are in, or all of
 * those they are in, on one line. A line break in `text` ends a sentence too.
 * Null when it says no more than those characters, or is too long to be one.
 */
export function sentenceAround(text: string, from: number, to: number): string | null {
  while (from < to && /\s/.test(text[from])) from++;
  while (from < to && /\s/.test(text[to - 1])) to--;
  if (from === to) return null;
  const start = text.lastIndexOf("\n", from - 1) + 1;
  const firstEnd = text.indexOf("\n", from);
  const first = text.slice(start, firstEnd < 0 ? undefined : firstEnd);
  const lastStart = text.lastIndexOf("\n", to - 1) + 1;
  const lastEnd = text.indexOf("\n", to);
  const last = text.slice(lastStart, lastEnd < 0 ? undefined : lastEnd);

  const begin = start + sentenceBounds(first).findLast((at) => start + at <= from)!;
  const end = lastStart + sentenceBounds(last).find((at) => lastStart + at >= to)!;
  const sentence = oneLine(text.slice(begin, end));
  if (sentence.length > MAX_LENGTH || bareWord(sentence) === bareWord(oneLine(text.slice(from, to)))) return null;
  return sentence;
}

/**
 * The term to add for `part`, as the Dictionary looked it up, of `text`,
 * chosen on a page after `before`: written as in Dictation (newWordTerm).
 */
export function termToAdd(before: string, text: string, part: string): string {
  const [opening] = /[^\p{L}\p{N}\s]*$/u.exec(before)!;
  const words = before.slice(0, before.length - opening.length).split(/\s+/);
  // A quotation mark right before the text tells that a sentence starts there.
  return newWordTerm([...words, opening + text], words.length, part);
}
