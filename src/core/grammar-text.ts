/** A run of an example sentence's English, bold when the grammar point is about it. */
export type ExamplePart = { text: string; bold: boolean };

const MARK = "**";

/**
 * The runs of `english`, split at its `**` marks: "She **is reading** a
 * book." is "She ", then "is reading" in bold, then " a book.". Null when
 * the marks are not paired.
 */
export function exampleParts(english: string): ExamplePart[] | null {
  const pieces = english.split(MARK);
  if (pieces.length % 2 === 0) return null;
  return pieces.map((text, i) => ({ text, bold: i % 2 === 1 })).filter((part) => part.text !== "");
}

/** What a lesson is about, as the path sums it up: the first sentence of its `explanation`, without its marks. */
export function lessonSummary(explanation: string): string {
  const paragraph = explanation.split(/\n\s*\n/)[0].replaceAll(MARK, "").replace(/\s+/g, " ").trim();
  return paragraph.split(/(?<=[.!?…])\s/)[0];
}

/** `english` as it is said: without its `**` marks. */
export function spokenExample(english: string): string {
  return english.replaceAll(MARK, "");
}

/**
 * An explanation tidied: NFC, one kind of line break, no spaces at the
 * ends of lines, at most one blank line between paragraphs, trimmed.
 */
export function tidyExplanation(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * The runs of `text` as exampleParts splits them, or all of it plain when
 * its marks are not paired: an explanation, or an example saved before
 * marks were checked, still reads.
 */
export function boldRuns(text: string): ExamplePart[] {
  return exampleParts(text) ?? [{ text, bold: false }];
}
