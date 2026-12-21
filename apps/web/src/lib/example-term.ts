/** A piece of an example sentence: the Word's term as it appears there, or not. */
export type ExamplePart = { text: string; term: boolean };

/**
 * Splits `example` into the places where `term` appears, in any of its
 * regular inflected forms (wants, wanted, studies, stopped, making), and
 * the text between them, so the Word can stand out in its example.
 * Irregular forms such as "went" for "go" are not found.
 */
export function markTerm(example: string, term: string): ExamplePart[] {
  const parts: ExamplePart[] = [];
  // Lookarounds, not \b, so a term ending in "." (Mr.) still matches.
  const pattern = new RegExp(`(?<!\\w)${termPattern(term)}(?!\\w)`, "gi");
  let last = 0;
  for (const match of example.matchAll(pattern)) {
    if (match.index > last) parts.push({ text: example.slice(last, match.index), term: false });
    parts.push({ text: match[0], term: true });
    last = match.index + match[0].length;
  }
  if (last < example.length) parts.push({ text: example.slice(last), term: false });
  return parts;
}

/**
 * A pattern for `term` in its forms: a single word inflected, or a phrase
 * with its first word inflected (looked up) or its last (ice creams).
 */
function termPattern(term: string) {
  const words = term.toLowerCase().trim().split(/\s+/);
  const anyForm = (word: string) =>
    `(?:${inflections(word)
      .sort((a, b) => b.length - a.length)
      .map(escape)
      .join("|")})`;
  if (words.length === 1) return anyForm(words[0]);
  const between = words.slice(1, -1).map(escape);
  return [anyForm(words[0]), ...between, anyForm(words.at(-1)!)].join("\\s+");
}

/** `word` and the forms regular English inflection makes of it. */
function inflections(word: string): string[] {
  // A one-letter Word (a, I) would turn up inside "as" and "is".
  if (word.length < 2) return [word];
  const forms = new Set([word]);
  forms.add(/(?:s|x|z|ch|sh|o)$/.test(word) ? `${word}es` : `${word}s`);
  // Two-letter Words (be, go, do, me) make their other forms irregularly,
  // and "be" + d would turn up inside "bed".
  if (word.length === 2) return [...forms];
  if (word.endsWith("ie")) {
    // die → died, dying
    forms.add(`${word}d`).add(`${word.slice(0, -2)}ying`);
  } else if (word.endsWith("e")) {
    // move → moved, moving
    forms.add(`${word}d`).add(`${word.slice(0, -1)}ing`);
  } else if (/[^aeiou]y$/.test(word)) {
    // study → studies, studied, studying
    const stem = word.slice(0, -1);
    forms.add(`${stem}ies`).add(`${stem}ied`).add(`${word}ing`);
  } else {
    forms.add(`${word}ed`).add(`${word}ing`);
    // stop → stopped, run → running: one vowel before a final consonant.
    if (/(?:^|[^aeiou])[aeiou][bcdfgklmnprtvz]$/.test(word)) {
      const last = word.at(-1);
      forms.add(`${word}${last}ed`).add(`${word}${last}ing`);
    }
  }
  return [...forms];
}

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
