import { RESERVED_SLUGS, tidyLine } from "./content-text";
import { LEVEL_SCALES, type LevelScale } from "./course";
import { VOCABULARY_TOPICS, vocabularyTopic } from "./vocabulary-topic";

/** One course file as the Operator writes it. */
export type CourseFile = {
  slug: string;
  title: string;
  levelScale: LevelScale;
};

/** One Curated Deck file as the Operator writes it. */
export type CuratedDeckFile = {
  slug: string;
  /** The slug of the Deck's Course. */
  course: string;
  /** A label on the level scale of the Deck's Course. */
  level: string;
  /** The key of the Deck's Vocabulary Topic on VOCABULARY_TOPICS. */
  topic: string;
  words: LibraryWordInput[];
};

/**
 * One file of content/words: Library Words in no Curated Deck, which
 * Learners find in the Dictionary. Its Words are written as a deck file's.
 */
export type WordFile = {
  slug: string;
  words: LibraryWordInput[];
};

/**
 * A Word as a deck file writes it: as LibraryWordInput, but with the
 * Vietnamese of its example and Definition named `exampleVi` and
 * `definitionVi`, and with both halves of its Definition, as every Library
 * Word has.
 */
export type DeckFileWord = Omit<
  LibraryWordInput,
  "exampleTranslation" | "definition" | "definitionTranslation"
> & {
  exampleVi: string;
  definition: string;
  definitionVi: string;
};

/** The name of each field of a Word in a deck file, where it differs. */
const FILE_NAMES = { exampleTranslation: "exampleVi", definitionTranslation: "definitionVi" } as const;

/** `word` with its fields renamed by `names`, keeping their order. */
function renamed(word: object, names: Record<string, string>) {
  return Object.fromEntries(Object.entries(word).map(([k, v]) => [names[k] ?? k, v]));
}

/** `word` as a deck file writes it. */
export function deckFileWord(word: LibraryWordInput): DeckFileWord {
  return renamed(word, FILE_NAMES) as DeckFileWord;
}

/** The Word a deck file writes as `word`. */
export function wordFromDeckFile(word: DeckFileWord): LibraryWordInput {
  const names = Object.fromEntries(Object.entries(FILE_NAMES).map(([k, v]) => [v, k]));
  return renamed(word, names) as LibraryWordInput;
}

export type LibraryWordInput = {
  term: string;
  partOfSpeech: string;
  meaning: string;
  ipaUk: string;
  ipaUs: string;
  example: string;
  exampleTranslation: string;
  /**
   * The Definition in English. A Library Word must have it; a Personal Word
   * has none when it is left out or empty.
   */
  definition?: string;
  /** The Definition in Vietnamese, required as `definition` is. */
  definitionTranslation?: string;
};

/** The most characters a Definition may have, in each language. */
export const DEFINITION_MAX_LENGTH = 200;

/** The fields of a Word's Definition, in English and in Vietnamese. */
export const DEFINITION_FIELDS = ["definition", "definitionTranslation"] as const;

export const PARTS_OF_SPEECH = [
  "n",
  "v",
  "adj",
  "adv",
  "prep",
  "conj",
  "pron",
  "art",
  "det",
  "num",
  "interj",
  "phrase",
  "phrasal verb",
];

/** Thrown when course or deck files are malformed. Nothing is imported. */
export class CuratedDeckValidationError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid Curated Deck files:\n${problems.join("\n")}`);
    this.name = "CuratedDeckValidationError";
  }
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const COURSE_FIELDS = ["slug", "title", "levelScale"];
const DECK_FIELDS = ["slug", "course", "level", "topic", "words"];
const WORD_FILE_FIELDS = ["slug", "words"];
const WORD_TEXT_FIELDS = [
  "term",
  "meaning",
  "ipaUk",
  "ipaUs",
  "example",
  "exampleVi",
] as const;
const FILE_DEFINITION_FIELDS = ["definition", "definitionVi"] as const;
const WORD_FIELDS = ["partOfSpeech", ...WORD_TEXT_FIELDS, ...FILE_DEFINITION_FIELDS];

/** A term with single spaces between its words and none around them. */
export function normalizeTerm(term: string) {
  return term.trim().replace(/\s+/g, " ");
}

/**
 * What makes two Words the same Word: the term, whatever its case and extra
 * spaces, and the part of speech.
 */
export function sameWordKey(term: string, partOfSpeech: string) {
  return `${normalizeTerm(term).toLowerCase()} (${partOfSpeech})`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

/** A course or deck file: where it came from and its parsed JSON. */
export type ContentFile = { source: string; content: unknown };

type Files = ContentFile[];

/**
 * Checks course, deck and word files and returns them typed, or throws a
 * CuratedDeckValidationError listing every problem with its file and place.
 * A Deck's Course is one in the files or in `existingCourses`, which gives
 * the level scale of each Course already in the database.
 */
export function parseContentFiles(
  files: { courses: Files; decks: Files; words?: Files },
  existingCourses: Map<string, LevelScale>,
): { courses: CourseFile[]; decks: CuratedDeckFile[]; words: WordFile[] } {
  const problems: string[] = [];
  const problemIn = (source: string) => (path: string, message: string) =>
    problems.push(`${source}: ${path ? `${path}: ` : ""}${message}`);

  /** Checks the Words of a deck or word file; `where` names the file's kind. */
  function checkWords(
    words: unknown,
    problem: (path: string, message: string) => void,
    where: string,
  ) {
    if (!Array.isArray(words)) {
      problem("words", "must be a list");
      return;
    }
    const seen = new Set<string>();
    words.forEach((word: unknown, i) => {
      const at = `words[${i}]`;
      if (!isObject(word)) {
        problem(at, "must be an object");
        return;
      }
      if (!PARTS_OF_SPEECH.includes(word.partOfSpeech as string)) {
        problem(
          `${at}.partOfSpeech`,
          `must be one of ${PARTS_OF_SPEECH.join(", ")} (got ${JSON.stringify(word.partOfSpeech)})`,
        );
      }
      for (const field of [...WORD_TEXT_FIELDS, ...FILE_DEFINITION_FIELDS]) {
        if (!isText(word[field])) {
          problem(`${at}.${field}`, "must be a non-empty string");
        }
      }
      for (const field of FILE_DEFINITION_FIELDS) {
        const definition = word[field];
        if (isText(definition) && tidyLine(definition).length > DEFINITION_MAX_LENGTH) {
          problem(`${at}.${field}`, `must be at most ${DEFINITION_MAX_LENGTH} characters`);
        }
      }
      for (const field of Object.keys(word)) {
        if (!WORD_FIELDS.includes(field)) {
          problem(`${at}.${field}`, "unknown field");
        }
      }
      if (isText(word.term) && typeof word.partOfSpeech === "string") {
        const key = sameWordKey(word.term, word.partOfSpeech);
        if (seen.has(key)) problem(at, `"${key}" is already in ${where}`);
        seen.add(key);
      }
    });
  }

  /** Checks the slug of a file's object, which must be unique among `used`. */
  function checkSlug(
    content: Record<string, unknown>,
    source: string,
    used: Map<string, string>,
  ) {
    const { slug } = content;
    const problem = problemIn(source);
    if (typeof slug !== "string" || !SLUG.test(slug)) {
      problem("slug", "must be lowercase letters, digits and dashes");
    } else if (used.has(slug)) {
      problem("slug", `"${slug}" is already used by ${used.get(slug)}`);
    } else {
      used.set(slug, source);
    }
  }

  const scales = new Map(existingCourses);
  const courseSources = new Map<string, string>();
  for (const { source, content } of files.courses) {
    const problem = problemIn(source);
    if (!isObject(content)) {
      problem("", "must be an object");
      continue;
    }
    checkSlug(content, source, courseSources);
    if (RESERVED_SLUGS.has(content.slug as string)) {
      problem("slug", `"${content.slug}" is a page of the app`);
    }
    if (!isText(content.title)) problem("title", "must be a non-empty string");
    const { levelScale } = content;
    if (typeof levelScale === "string" && levelScale in LEVEL_SCALES) {
      if (typeof content.slug === "string" && !scales.has(content.slug)) {
        scales.set(content.slug, levelScale as LevelScale);
      }
    } else {
      problem(
        "levelScale",
        `must be one of ${Object.keys(LEVEL_SCALES).join(", ")} (got ${JSON.stringify(levelScale)})`,
      );
    }
    for (const field of Object.keys(content)) {
      if (!COURSE_FIELDS.includes(field)) problem(field, "unknown field");
    }
  }

  const deckSources = new Map<string, string>();
  /** The file of each Course, level and Topic a Deck has, as a key. */
  const deckTopics = new Map<string, string>();
  for (const { source, content } of files.decks) {
    const problem = problemIn(source);
    if (!isObject(content)) {
      problem("", "must be an object");
      continue;
    }
    checkSlug(content, source, deckSources);
    const scale = scales.get(content.course as string);
    if (!scale) {
      problem(
        "course",
        `no Course ${JSON.stringify(content.course)} in the files or the database`,
      );
    } else if (!(LEVEL_SCALES[scale] as readonly unknown[]).includes(content.level)) {
      problem(
        "level",
        `must be one of ${LEVEL_SCALES[scale].join(", ")} for Course "${content.course}" (got ${JSON.stringify(content.level)})`,
      );
    }
    if (!vocabularyTopic(content.topic as string)) {
      problem(
        "topic",
        `must be one of ${VOCABULARY_TOPICS.map((t) => t.key).join(", ")} (got ${JSON.stringify(content.topic)})`,
      );
    } else {
      const key = JSON.stringify([content.course, content.level, content.topic]);
      const other = deckTopics.get(key);
      if (other) {
        problem("topic", `${other} has a Deck of this Course, level and Topic already`);
      } else {
        deckTopics.set(key, source);
      }
    }
    for (const field of Object.keys(content)) {
      if (!DECK_FIELDS.includes(field)) problem(field, "unknown field");
    }

    checkWords(content.words, problem, "this Deck");
  }

  const wordFiles = files.words ?? [];
  const wordFileSources = new Map<string, string>();
  for (const { source, content } of wordFiles) {
    const problem = problemIn(source);
    if (!isObject(content)) {
      problem("", "must be an object");
      continue;
    }
    checkSlug(content, source, wordFileSources);
    for (const field of Object.keys(content)) {
      if (!WORD_FILE_FIELDS.includes(field)) problem(field, "unknown field");
    }
    checkWords(content.words, problem, "this file");
  }

  if (problems.length > 0) throw new CuratedDeckValidationError(problems);
  /** `file` with its Words as LibraryWordInput. */
  const typed = <T extends { words: LibraryWordInput[] }>(file: ContentFile) => {
    const content = file.content as Omit<T, "words"> & { words: DeckFileWord[] };
    return { ...content, words: content.words.map(wordFromDeckFile) } as T;
  };
  return {
    courses: files.courses.map((f) => f.content as CourseFile),
    decks: files.decks.map(typed<CuratedDeckFile>),
    words: wordFiles.map(typed<WordFile>),
  };
}
