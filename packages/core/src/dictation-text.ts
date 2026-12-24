/** Marks that stand for an apostrophe, and so do not count. */
export const APOSTROPHES = "'’‘`ʼ´′";
const APOSTROPHE = new RegExp(`[${APOSTROPHES}]`, "gu");

/** `text` with every apostrophe written alike. */
export function plainApostrophes(text: string): string {
  return text.replace(APOSTROPHE, "'");
}

/** A run of letters and digits, with the apostrophes and accents within it. */
const TOKEN = new RegExp(`[\\p{L}\\p{N}\\p{M}${APOSTROPHES}]+`, "gu");

/** A word of a text as Dictation compares it, with where it stands in that text. */
type Token = { word: string; from: number; to: number; raw: string };

/** The words of `text`, each with the characters [from, to) it was read from. */
function tokens(text: string): Token[] {
  const found: Token[] = [];
  for (const match of text.matchAll(TOKEN)) {
    const word = match[0].replace(APOSTROPHE, "").normalize("NFC").toLowerCase();
    if (word) found.push({ word, from: match.index, to: match.index + match[0].length, raw: match[0] });
  }
  return found;
}

/** Each word of `text` as Dictation compares it, with how it was first written there, as "doesn't" for "doesnt". */
export function writtenWords(text: string): Map<string, string> {
  const written = new Map<string, string>();
  for (const { word, raw } of tokens(text)) if (!written.has(word)) written.set(word, raw);
  return written;
}

/**
 * The words of a Dictation Line as Dictation compares them: letter case,
 * punctuation, apostrophes (straight, curly or alike) and extra spaces do not
 * count, and a hyphen or dash counts as a space. "Well-known, isn't it?"
 * is ["well", "known", "isnt", "it"].
 */
export function dictationWords(text: string): string[] {
  return tokens(text).map(({ word }) => word);
}

/**
 * Which lines of a Song Lesson's lyrics are repeated lines: those whose
 * words, compared as dictationWords does, are those of an earlier line, as a
 * chorus sung again is.
 */
export function repeatedLines(lines: string[]): boolean[] {
  const sung = new Set<string>();
  return lines.map((line) => {
    const words = dictationWords(line).join(" ");
    if (sung.has(words)) return true;
    sung.add(words);
    return false;
  });
}

/**
 * Where the words of `phrase` first stand together, in order, among the
 * words of `line` from the word `from` on, as a word index; -1 when they do
 * not, or `phrase` has no words.
 */
export function findPhrase(line: string, phrase: string, from = 0): number {
  const words = dictationWords(line);
  const wanted = dictationWords(phrase);
  if (wanted.length === 0) return -1;
  for (let start = from; start + wanted.length <= words.length; start++) {
    if (startsWith(words, start, wanted)) return start;
  }
  return -1;
}

/** A Dictation Line as grading needs it. */
type GradedLine = { english: string; acceptedSpellings: { phrase: string; spelling: string }[] };

/** Some words of a Dictation Line, by word index: [from, to). */
export type WordRange = { from: number; to: number };

/** The first mistake from the left in a typed Dictation Line. */
export type DictationMistake = {
  kind: "wrong-word" | "missing-word" | "extra-word" | "joined-words" | "split-word" | "wrong-letter";
  /** The characters of the typed text at fault, [from, to). */
  from: number;
  to: number;
  /** For a wrong letter, the characters of that letter in the typed text. */
  letter?: { from: number; to: number };
  /** Where in the typed text the Learner goes on to fix it. */
  cursor: number;
  /** The words of the line that stand where the mistake is: none for an extra word. */
  answer: WordRange;
};

export type DictationGrade = { right: true } | { right: false; mistake: DictationMistake };

/** Words of the line, `phrase`, that may be typed as `spelling`. */
type Way = { phrase: string[]; spelling: string[] };

/**
 * Grades `typed` against the Dictation Line `line`, compared as
 * dictationWords does. Wherever the phrase of an Accepted Spelling stands in
 * the line, that spelling is right too, so "its" is right for "it's" but
 * "it is" is not. Wrong, it tells the first mistake from the left, and where
 * it is, without the right words. Pure, so the browser and the core grade
 * alike.
 */
export function gradeDictation(line: GradedLine, typed: string): DictationGrade {
  const words = dictationWords(line.english);
  const typedTokens = tokens(typed);
  const typedWords = typedTokens.map(({ word }) => word);
  const spellings = line.acceptedSpellings
    .map(({ phrase, spelling }) => ({ phrase: dictationWords(phrase), spelling: dictationWords(spelling) }))
    // Without words, one would let its phrase be left out.
    .filter(({ phrase, spelling }) => phrase.length > 0 && spelling.length > 0);
  /** How the line may go on from its word `at`: as written, or as a spelling there. */
  const waysAt = (at: number): Way[] =>
    at < words.length
      ? [{ phrase: [words[at]], spelling: [words[at]] }, ...spellings.filter(({ phrase }) => startsWith(words, at, phrase))]
      : [];

  // For each word of the line, how many typed words can stand for all the
  // words before it: several answers, as spellings differ in length.
  const reached = Array.from({ length: words.length + 1 }, () => new Set<number>());
  reached[0].add(0);
  for (let at = 0; at < words.length; at++) {
    for (const typedAt of reached[at]) {
      for (const { phrase, spelling } of waysAt(at)) {
        if (startsWith(typedWords, typedAt, spelling)) {
          reached[at + phrase.length].add(typedAt + spelling.length);
        }
      }
    }
  }
  if (typedWords.length > 0 && reached[words.length].has(typedWords.length)) return { right: true };

  // The mistake is where the typed words stop following the line: after as
  // many of them as can be right, and then as much of the line as they cover.
  let at = 0;
  let typedAt = 0;
  reached.forEach((typedAts, lineAt) => {
    for (const t of typedAts) {
      if (t > typedAt || (t === typedAt && lineAt > at)) [at, typedAt] = [lineAt, t];
    }
  });

  /** Whether the typed words from `t` go on as the line does from its word `lineAt`. */
  const goesOn = (lineAt: number, t: number) =>
    waysAt(lineAt).some(({ spelling }) => startsWith(typedWords, t, spelling));
  const token = typedTokens.at(typedAt);
  const answer = (count: number) => ({ from: at, to: at + count });

  // Words left out: their gap goes before the next typed word, or after the last.
  for (let missing = 1; missing <= MOST_MISSING && at + missing <= words.length; missing++) {
    if (token ? goesOn(at + missing, typedAt) : missing === 1) {
      const gap = token?.from ?? typedTokens.at(-1)?.to ?? 0;
      return { right: false, mistake: { kind: "missing-word", from: gap, to: gap, cursor: gap, answer: answer(missing) } };
    }
  }
  // With nothing typed past here, the line goes on (a word is missing) or it was right.
  if (!token) throw new Error("A line typed right to its end is right");

  const wrong = (mistake: Omit<DictationMistake, "answer">, count = 1): DictationGrade => ({
    right: false,
    mistake: { ...mistake, answer: answer(count) },
  });
  // A word too many: past the end of the line, or before what should be there.
  if (at === words.length || goesOn(at, typedAt + 1)) {
    return wrong({ kind: "extra-word", from: token.from, to: token.to, cursor: token.to }, 0);
  }
  // Words run together, such as "allday": the cursor goes where the first ends.
  let joined = words[at];
  for (let count = 2; at + count <= words.length && joined.length < token.word.length; count++) {
    joined += words[at + count - 1];
    if (joined === token.word) {
      const cursor = token.from + letterOffset(token, words[at].length);
      return wrong({ kind: "joined-words", from: token.from, to: token.to, cursor }, count);
    }
  }
  // A word in parts, such as "every where": up to MOST_PARTS, as more is no
  // longer the word heard. The cursor goes after the first part.
  let parts = token.word;
  for (let count = 2; count <= MOST_PARTS && parts.length < words[at].length; count++) {
    const part = typedTokens.at(typedAt + count - 1);
    if (!part) break;
    parts += part.word;
    if (parts === words[at]) return wrong({ kind: "split-word", from: token.from, to: part.to, cursor: token.to });
  }
  // One letter off in a long word, as written or as a spelling of it: a slip
  // of the hand. The cursor goes after that letter.
  for (const { spelling } of waysAt(at)) {
    const slip = spelling.length === 1 ? wrongLetter(spelling[0], token.word) : null;
    if (slip === null) continue;
    const letter = { from: token.from + letterOffset(token, slip), to: token.from + letterOffset(token, slip + 1) };
    return wrong({ kind: "wrong-letter", from: token.from, to: token.to, letter, cursor: letter.to });
  }
  return wrong({ kind: "wrong-word", from: token.from, to: token.to, cursor: token.to });
}

/** The most words in a row told apart as left out. */
const MOST_MISSING = 3;

/** The fewest letters a word has for one wrong letter in it to be told apart. */
const FEWEST_LETTERS = 5;

/**
 * Which letter of `typed` alone differs from `word`, if `word` has at least
 * FEWEST_LETTERS letters and `typed` as many; otherwise null.
 */
function wrongLetter(word: string, typed: string): number | null {
  const wanted = [...word];
  const got = [...typed];
  if (wanted.length < FEWEST_LETTERS || got.length !== wanted.length) return null;
  const differ = wanted.flatMap((letter, i) => (letter === got[i] ? [] : [i]));
  return differ.length === 1 ? differ[0] : null;
}

/** The most parts a word split by mistake is told apart in. */
const MOST_PARTS = 3;

/** An accent typed as a mark of its own, which belongs to the letter before it. */
const MARK = /\p{M}/u;

/**
 * Where in its typed text the letter `index` of the word of `token` stands,
 * counted from the token's start: apostrophes in it are not letters, and an
 * accent typed apart goes with its letter.
 */
function letterOffset(token: Token, index: number): number {
  let letters = 0;
  let offset = 0;
  for (const char of token.raw) {
    if (letters === index && !MARK.test(char)) break;
    if (!APOSTROPHES.includes(char) && !MARK.test(char)) letters++;
    offset += char.length;
  }
  return offset;
}

/** A piece of a Dictation Line as revealDictationLine shows it. */
export type RevealedPart = { text: string; part: "shown" | "answer" | "masked" };

/**
 * The Dictation Line `english` with its words up to the mistake shown, the
 * words of `answer` marked as the answer, and every later word masked by a
 * `*` for each letter. Punctuation and spaces stay as written.
 */
export function revealDictationLine(english: string, answer: WordRange): RevealedPart[] {
  const parts: RevealedPart[] = [];
  const add = (text: string, part: RevealedPart["part"]) => {
    if (!text) return;
    const last = parts.at(-1);
    if (last?.part === part) last.text += text;
    else parts.push({ text, part });
  };
  const words = tokens(english);
  let end = 0;
  words.forEach((token, i) => {
    // Between two words of the answer, it is part of it.
    add(english.slice(end, token.from), i > answer.from && i < answer.to ? "answer" : "shown");
    if (i < answer.from) add(token.raw, "shown");
    else if (i < answer.to) add(token.raw, "answer");
    else add("*".repeat([...token.word].length), "masked");
    end = token.to;
  });
  add(english.slice(end), "shown");
  return parts;
}

/** Whether `typed` is the Dictation Line `line`, as gradeDictation grades it. */
export function isDictationRight(line: GradedLine, typed: string): boolean {
  return gradeDictation(line, typed).right;
}

/** Whether `wanted` stands in `words` from index `at`. */
function startsWith(words: string[], at: number, wanted: string[]): boolean {
  return wanted.every((word, i) => words[at + i] === word);
}
