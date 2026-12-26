import { bareWord, pressedText } from "@flumii/core/pressed-text";

/** The longest text to look up, in characters. */
export const MAX_LENGTH = 50;

/** A letter outside the English alphabet, as in "học". */
const FOREIGN_LETTER = /(?![a-z])\p{L}/iu;

/**
 * What to look up of the text `selected` on a page: a word or a short phrase
 * of English, without what stands around it. Null when there is nothing to
 * look up, as for a number, a text in Vietnamese or a long one.
 */
export function textToLookUp(selected: string): string | null {
  const text = bareWord(selected.normalize("NFC").replace(/\s+/g, " "));
  if (text.length > MAX_LENGTH || !/[a-z]/i.test(text) || FOREIGN_LETTER.test(text)) return null;
  // Blank for what the Dictionary takes as a number, such as "26th".
  return pressedText(text) ? text : null;
}
