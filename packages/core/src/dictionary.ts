import { and, asc, eq, inArray, sql, type SQL } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps } from ".";
import { baseForms, endsLikeComparison, hyphenated, phraseBaseForms, uncontracted } from "./base-form";
import { tidyLine } from "./content-text";
import { cefrLevel, type CefrLevel } from "./course";
import { APOSTROPHES, plainApostrophes } from "./dictation-text";
import { knowsWord } from "./known-word";
import { libraryWordFields, visibleTo } from "./library-word";
import { wordLists, type WordListWord } from "./word-list";

/** How many Words a look-up in the Dictionary gives at a time. */
export const LOOK_UP_PAGE = 30;

/** How many Words the Dictionary guesses at most for a text that matches none. */
const MAX_GUESSES = 8;

/** The shortest text to guess for; in a shorter one every letter counts. */
const MIN_GUESSED_LENGTH = 4;

/** The longest text to guess for, well within what Postgres compares. */
const MAX_GUESSED_LENGTH = 50;

/** What a phrase kept as a Word may end with, as "What's up?" does. */
const PHRASE_END = ".?!…";

/** A Word found in the Dictionary. */
export type DictionaryWord = WordListWord & {
  /** The ids of the Learner's Word Lists that hold it, in the order wordLists gives them. */
  listIds: string[];
  /**
   * The lowest CEFR level of the published Curated Decks that hold it: the
   * earliest a Learner would meet it. Null when none does.
   */
  level: CefrLevel | null;
};

/** What a look-up gives: one page of `words` out of `total`. */
export type LookUp = {
  words: DictionaryWord[];
  total: number;
  /** Whether nothing matches, and `words` are only spelled like the text. */
  guessed: boolean;
};

/** A Word found for a word or phrase pressed in a line. */
export type PressedWord = DictionaryWord & {
  /** Whether the part it is found for is only a form of it, as "went" is of go. */
  viaBaseForm: boolean;
};

/** What the Dictionary has for one part of a word pressed in a line, or for a whole phrase. */
export type PressedWordPart = {
  /** The part as it is looked up. */
  text: string;
  /** The Words that are exactly it, then those of its Base Forms; none when the Learner sees no such Word. */
  words: PressedWord[];
};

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

/** Ends a sentence, whatever closes after it, as in “Really?”. */
const SENTENCE_END = /[.!?…:][^\p{L}\p{N}]*$/u;

/**
 * Has a full stop of its own, and a name most often after it: "Dr.", "J.",
 * "U.S."; but not "I." or "p.m.", which a sentence ends with.
 */
const ABBREVIATION = /^[^\p{L}]*(?!(?:i|[ap]\.m)\.$)(?:mr|mrs|ms|dr|prof|st|(?:\p{L}\.)*\p{L})\.$/iu;

/** Whether a sentence starts at the `at`-th of the `words` of a line, one quoted within another too. */
function startsSentence(words: string[], at: number): boolean {
  // A dash or a quotation mark by itself is no word.
  const before = words.slice(0, at).findLast((word) => /[\p{L}\p{N}]/u.test(word));
  if (before === undefined) return true;
  if (SENTENCE_END.test(before)) return !ABBREVIATION.test(before);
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

/** Whether `text`, as pressedText gives it, is of several words with spaces between. */
function isPhrase(text: string): boolean {
  return text.includes(" ");
}

/** The words that hyphens join in `text`, each looked up by itself; none when it has no hyphen. */
function hyphenatedParts(text: string): string[] {
  const joined = hyphenated(text);
  return joined.length > 1 ? joined.map(pressedText).filter(Boolean).flatMap(uncontracted) : [];
}

/** The letters of `text` in order, the same for texts that only swap theirs. */
function sortedLetters(text: SQL): SQL {
  return sql`(select string_agg(letter, '' order by letter) from regexp_split_to_table(${text}, '') letter)`;
}

export function dictionaries(deps: CoreDeps) {
  const { db } = deps;
  const { listsHoldingWords } = wordLists(deps);
  const term = sql`lower(${schema.word.term})`;

  /** The level of each of `wordIds` that has one: see DictionaryWord. */
  async function levelsOf(wordIds: string[]): Promise<Record<string, CefrLevel>> {
    if (wordIds.length === 0) return {};
    const rows = await db
      .selectDistinct({
        wordId: schema.deckWord.wordId,
        scale: schema.course.levelScale,
        level: schema.deck.level,
      })
      .from(schema.deckWord)
      .innerJoin(schema.deck, eq(schema.deck.id, schema.deckWord.deckId))
      .innerJoin(schema.course, eq(schema.course.id, schema.deck.courseId))
      .where(and(inArray(schema.deckWord.wordId, wordIds), eq(schema.deck.state, "published")));
    const levels: Record<string, CefrLevel> = {};
    for (const { wordId, scale, level } of rows) {
      const cefr = cefrLevel(scale, level);
      // "A1" to "C2" are in order as they are spelled.
      if (cefr && (!levels[wordId] || cefr < levels[wordId])) levels[wordId] = cefr;
    }
    return levels;
  }

  /**
   * The Words the Learner can see that meet `condition`, by `rank`, then
   * shorter terms first, then by alphabet: `limit` of them from `offset` on.
   */
  async function find(
    learnerId: string,
    condition: SQL,
    rank: SQL,
    limit: number,
    offset = 0,
  ): Promise<Omit<LookUp, "guessed">> {
    const rows = await db
      .select({
        word: { ...libraryWordFields, learned: knowsWord(learnerId, schema.word.id) },
        owner: schema.word.learnerId,
        total: sql<number>`(count(*) over ())::int`,
      })
      .from(schema.word)
      // Drizzle names the table of each column only in a query with a join,
      // and knowsWord needs it named.
      .innerJoin(schema.learner, eq(schema.learner.id, learnerId))
      .where(and(visibleTo(learnerId), condition))
      .orderBy(
        rank,
        sql`length(${schema.word.term})`,
        asc(term),
        asc(schema.word.partOfSpeech),
        asc(schema.word.id),
      )
      .limit(limit)
      .offset(offset);
    const ids = rows.map((row) => row.word.id);
    const [holding, levels] = await Promise.all([
      listsHoldingWords(learnerId, ids),
      levelsOf(ids),
    ]);
    return {
      words: rows.map(({ owner, word }) => ({
        ...word,
        personal: owner !== null,
        listIds: holding[word.id] ?? [],
        level: levels[word.id] ?? null,
      })),
      total: rows[0]?.total ?? 0,
    };
  }

  /**
   * The Words the Learner can see whose term is one of `terms`, each as
   * pressedText gives it, by that term. Any of the marks `closing` that a
   * Word's own term ends with do not count: the full stop of "Mr." is lost
   * from a pressed word with the line's own.
   */
  async function wordsByTerm(
    learnerId: string,
    terms: string[],
    closing = ".",
  ): Promise<Map<string, DictionaryWord[]>> {
    const sought = [...new Set(terms)];
    const written = sql`rtrim(translate(${term}, ${APOSTROPHES}::text, ${"'".repeat(APOSTROPHES.length)}::text), ${closing}::text)`;
    const { words } = await find(learnerId, inArray(written, sought), term, LOOK_UP_PAGE * sought.length);
    const atEnd = new RegExp(`[${closing}]+$`, "u");
    return Map.groupBy(words, (found) => plainApostrophes(found.term.toLowerCase()).replace(atEnd, ""));
  }

  /** What lookUpPressedWord gives for the phrase `text`. */
  async function lookUpPhrase(learnerId: string, text: string): Promise<PressedWordPart> {
    const bases = phraseBaseForms(text);
    const byTerm = await wordsByTerm(learnerId, [text, ...bases], PHRASE_END);
    // Of any part of speech: "give up" may be kept as a phrase, though "gave" is of a verb.
    const wordsOf = (sought: string, viaBaseForm: boolean) =>
      (byTerm.get(sought) ?? []).map((found) => ({ ...found, viaBaseForm }));
    return { text, words: [...wordsOf(text, false), ...bases.flatMap((base) => wordsOf(base, true))] };
  }

  return {
    /**
     * Looks up `text`, whatever its case and extra spaces, among every
     * Library Word and the Learner's own Personal Words: the term that is
     * exactly it, then terms starting with it, then phrases with a later
     * word starting with it; shorter terms first, then by alphabet. Gives
     * LOOK_UP_PAGE of them from `offset` on, and nothing for a blank text.
     *
     * When none match, guesses: the terms with letters of `text` swapped, then
     * those a letter or two away from it, nearest first; of these, the ones
     * with the same first letter first, as it is seldom the one mistyped.
     */
    async lookUpWords(learnerId: string, text: string, offset = 0): Promise<LookUp> {
      const sought = soughtTerm(text);
      if (!sought) return { words: [], total: 0, guessed: false };
      const found = await find(
        learnerId,
        // With a space before both, the text only matches where a word starts.
        // strpos, unlike LIKE, takes % and _ as they are.
        sql`strpos(' ' || ${term}, ' ' || ${sought}::text) > 0`,
        sql`case when ${term} = ${sought} then 0 when starts_with(${term}, ${sought}) then 1 else 2 end`,
        LOOK_UP_PAGE,
        offset,
      );
      if (
        found.words.length > 0 ||
        offset > 0 ||
        sought.length < MIN_GUESSED_LENGTH ||
        sought.length > MAX_GUESSED_LENGTH
      ) {
        return { ...found, guessed: false };
      }

      // Cut to what can be near, as Postgres refuses to compare long texts.
      const distance = sql`levenshtein_less_equal(left(${term}, ${MAX_GUESSED_LENGTH + 3}::int), ${sought}::text, 2)`;
      // Letters swapped, the commonest slip, count as two changes: told by
      // the term having the very same letters.
      const swapped = sql`(${distance} <= 2 and ${sortedLetters(term)} = ${sortedLetters(sql`${sought}::text`)})`;
      const changes = sought.length > MIN_GUESSED_LENGTH ? 2 : 1;
      const near = await find(
        learnerId,
        sql`(${distance} <= ${changes}::int or ${swapped})`,
        sql`case when ${swapped} then 0 else ${distance} * 2 end
          + case when left(${term}, 1) = left(${sought}::text, 1) then 0 else 1 end`,
        MAX_GUESSES,
      );
      return { ...near, guessed: near.words.length > 0 };
    },

    /**
     * Looks up `word`, pressed in a line of English, among the same Words as
     * lookUpWords: only those whose term is exactly it, whatever its case,
     * its apostrophes and the punctuation around it, or a Base Form of it.
     * Gives one part for each word it is short for, as "do" and "not" for
     * "don't", and for each that a hyphen joins when it is no Word whole;
     * exactly it first even then; none for a blank or a number in digits, as "26th".
     *
     * `word` may be a phrase, as "gave up": always one part, never split into
     * its words, with the Words that are exactly it, then those that are it
     * with a Base Form of its first word.
     */
    async lookUpPressedWord(learnerId: string, word: string): Promise<PressedWordPart[]> {
      const text = pressedText(word);
      if (!text) return [];
      if (isPhrase(text)) return [await lookUpPhrase(learnerId, text)];

      const parts = uncontracted(text);
      const texts = [text, ...parts.flatMap((part) => [part, ...hyphenatedParts(part)])];
      const byTerm = await wordsByTerm(
        learnerId,
        texts.flatMap((each) => [each, ...baseForms(each).map((base) => base.term)]),
      );

      function look(part: string): PressedWordPart {
        const exact = byTerm.get(part) ?? [];
        const bases = baseForms(part).flatMap(({ term: base, partsOfSpeech }) =>
          (byTerm.get(base) ?? []).map((found) => ({ found, fits: partsOfSpeech.includes(found.partOfSpeech) })),
        );
        const fitting = bases.filter((base) => base.fits);
        // "planned" is of the verb plan; the noun still helps when the library has only that.
        const shown = exact.length + fitting.length > 0 || endsLikeComparison(part) ? fitting : bases;
        return {
          text: part,
          words: [
            ...exact.map((found) => ({ ...found, viaBaseForm: false })),
            ...shown.map(({ found }) => ({ ...found, viaBaseForm: true })),
          ],
        };
      }

      const found = parts.flatMap((part) => {
        const whole = look(part);
        const joined = hyphenatedParts(part);
        return whole.words.length > 0 || joined.length === 0 ? [whole] : joined.map(look);
      });
      // A Learner may have added the contraction itself.
      if (byTerm.has(text)) found.unshift(look(text));
      // Each part once, as in "bye-bye".
      return [...new Map(found.map((part) => [part.text, part])).values()];
    },
  };
}
