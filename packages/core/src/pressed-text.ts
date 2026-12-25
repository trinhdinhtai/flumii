import { tidyLine } from "./content-text";
import { plainApostrophes } from "./dictation-text";

/** `text` as the Dictionary looks it up: in lower case, without extra spaces. */
export function soughtTerm(text: string): string {
  // Postgres takes no NUL in a text, and an address may hold one.
  return tidyLine(text.replaceAll("\0", " ")).toLowerCase();
}

/** What stands around a word without being of it, as in “snow,”. */
const AROUND = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}\p{M}]+$/gu;

/** `word` of a line as written there, without what stands around it: "p.m" for "p.m.,". */
export function bareWord(word: string): string {
  return word.replace(AROUND, "");
}

/**
 * `word` as it is looked up when pressed in a line: without what stands
 * around it, every apostrophe alike. Blank when there is nothing to look up,
 * as for a number in digits, unless a phrase starts with it: "24 hours".
 */
export function pressedText(word: string): string {
  const text = plainApostrophes(soughtTerm(bareWord(word.normalize("NFC"))));
  return /^\p{N}/u.test(text) && !/ .*\p{L}/u.test(text) ? "" : text;
}

/** `text`, a part of `word` as it is looked up, as the line writes it: "Tom" for the "tom" of "Tom's". */
export function writtenPart(word: string, text: string): string {
  const bare = bareWord(word.normalize("NFC"));
  const from = plainApostrophes(bare.toLowerCase()).indexOf(text);
  return from < 0 ? text : bare.slice(from, from + text.length);
}
