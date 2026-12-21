import { and, asc, count, eq, inArray, type SQL } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps } from ".";
import { freeSlug, tidyLine } from "./content-text";
import { isUniqueViolation } from "./db-errors";
import { LEVEL_SCALES, type LevelScale } from "./course";
import {
  VOCABULARY_TOPICS,
  vocabularyTopic,
  type VocabularyTopic,
} from "./vocabulary-topic";
import {
  normalizeTerm,
  parseContentFiles,
  type ContentFile,
  type LibraryWordInput,
} from "./curated-deck-file";
import { knowsWord } from "./known-word";
import { libraryWordFields, sameLibraryWord } from "./library-word";

/**
 * A Library Word, with the public URL of its term spoken in each accent,
 * or null while there is none (ADR 0006), and its Definition in English
 * and Vietnamese, empty when it has none.
 */
export type LibraryWord = LibraryWordInput & {
  id: string;
  audioUk: string | null;
  audioUs: string | null;
  definition: string;
  definitionTranslation: string;
};

/** Draft, published or hidden: Learners only see published Decks. */
export type DeckState = (typeof schema.deck.state.enumValues)[number];

/**
 * A Curated Deck: the Words of one Vocabulary Topic at one level of a
 * Course, which has no other Deck of that Topic and level. It has no title
 * of its own; people read it by its Topic (ADR 0005).
 */
export type CuratedDeckSummary = {
  slug: string;
  course: { slug: string; title: string; levelScale: LevelScale };
  /** A label on the level scale of the Deck's Course. */
  level: string;
  state: DeckState;
  topic: VocabularyTopic;
  wordCount: number;
};

/**
 * What an import did: the Courses and Decks it created and the slugs it
 * skipped because they already exist, and the Library Words it created or
 * reused.
 */
export type ImportSummary = {
  courses: { created: number; skipped: string[] };
  decks: { created: number; skipped: string[] };
  words: { created: number; reused: number };
};

export type CuratedDeck = Omit<CuratedDeckSummary, "wordCount" | "state"> & {
  words: LibraryWord[];
};

/**
 * What an Operator writes for a Curated Deck: a level on its Course's scale
 * and the key of a Vocabulary Topic on VOCABULARY_TOPICS.
 */
export type CuratedDeckDetails = { level: string; topicKey: string };

/**
 * Thrown when a Curated Deck would have the level and Vocabulary Topic of
 * another Deck of its Course.
 */
export class DeckTopicTakenError extends Error {
  constructor() {
    super("The Course has a Curated Deck of this level and Topic already");
    this.name = "DeckTopicTakenError";
  }
}

/** Thrown when a Curated Deck's level is not on its Course's level scale. */
export class LevelNotOnScaleError extends Error {
  constructor(level: string, course: string) {
    super(`"${level}" is not a level of Course "${course}"`);
    this.name = "LevelNotOnScaleError";
  }
}

/** Published Curated Decks of one Course with the same Vocabulary Topic. */
export type CuratedDeckGroup = {
  topic: VocabularyTopic;
  decks: CuratedDeckSummary[];
};

/** Which published Curated Decks a Learner looks at: a Course's, and a level's. */
export type CuratedDeckFilter = { course?: string; level?: string };

type Files = ContentFile[];

/** The condition for published Curated Decks matching `filter`. */
function publishedDecks(filter: CuratedDeckFilter): SQL | undefined {
  return and(
    eq(schema.deck.state, "published"),
    filter.course === undefined
      ? undefined
      : eq(schema.course.slug, filter.course),
    filter.level === undefined ? undefined : eq(schema.deck.level, filter.level),
  );
}

/** The place of the Vocabulary Topic `topic` on VOCABULARY_TOPICS. */
function topicPlace(topic: VocabularyTopic): number {
  return VOCABULARY_TOPICS.findIndex((t) => t.key === topic.key);
}

/**
 * Curated Decks matching `where`, with their number of Words: in the order
 * their Courses were created, then of their Topics on VOCABULARY_TOPICS,
 * then easiest level first.
 */
export async function listDecks(
  { db }: CoreDeps,
  where?: SQL,
): Promise<CuratedDeckSummary[]> {
  const rows = await db
    .select({
      slug: schema.deck.slug,
      courseSeq: schema.course.seq,
      courseSlug: schema.course.slug,
      courseTitle: schema.course.title,
      levelScale: schema.course.levelScale,
      level: schema.deck.level,
      state: schema.deck.state,
      topicKey: schema.deck.topicKey,
      wordCount: count(schema.deckWord.wordId),
    })
    .from(schema.deck)
    .innerJoin(schema.course, eq(schema.course.id, schema.deck.courseId))
    .leftJoin(schema.deckWord, eq(schema.deckWord.deckId, schema.deck.id))
    .where(and(eq(schema.deck.kind, "curated"), where))
    .groupBy(schema.deck.id, schema.course.id);
  const decks = rows.map((row) => ({
    courseSeq: row.courseSeq!,
    levelPlace: (LEVEL_SCALES[row.levelScale] as readonly string[]).indexOf(
      row.level,
    ),
    deck: {
      slug: row.slug!,
      course: {
        slug: row.courseSlug,
        title: row.courseTitle,
        levelScale: row.levelScale,
      },
      level: row.level,
      state: row.state,
      topic: deckTopic(row.topicKey),
      wordCount: row.wordCount,
    },
  }));
  decks.sort(
    (a, b) =>
      a.courseSeq - b.courseSeq ||
      topicPlace(a.deck.topic) - topicPlace(b.deck.topic) ||
      a.levelPlace - b.levelPlace,
  );
  return decks.map(({ deck }) => deck);
}

/**
 * The Curated Decks that list the Word `wordId`, whatever their state, in
 * the order of listDecks.
 */
export function decksListingWord(deps: CoreDeps, wordId: string) {
  return listDecks(
    deps,
    inArray(
      schema.deck.id,
      deps.db
        .select({ deckId: schema.deckWord.deckId })
        .from(schema.deckWord)
        .where(eq(schema.deckWord.wordId, wordId)),
    ),
  );
}

/** The Vocabulary Topic a Deck keeps the key of; every Deck has one. */
function deckTopic(key: string): VocabularyTopic {
  const topic = vocabularyTopic(key);
  if (!topic) throw new Error(`No Vocabulary Topic "${key}"`);
  return topic;
}

export function curatedDecks(deps: CoreDeps) {
  const { db, clock } = deps;
  return {
    /**
     * Creates the Courses and Curated Decks of course and deck files that do
     * not exist yet; one whose slug exists, or whose Course has a Deck of
     * its level and Topic, is skipped, since content is edited in the app
     * (ADR 0002). Imported Decks are published. Word files add their Words
     * to the Word Library alone, in no Deck. Each Word, of a deck or word
     * file, is the Library Word with the same term and part of speech if
     * there is one, as it is in the library; otherwise it is new.
     */
    async importContent(files: {
      courses: Files;
      decks: Files;
      words?: Files;
    }): Promise<ImportSummary> {
      const now = clock.now();
      const summary: ImportSummary = {
        courses: { created: 0, skipped: [] },
        decks: { created: 0, skipped: [] },
        words: { created: 0, reused: 0 },
      };

      await db.transaction(async (tx) => {
        const existing = await tx
          .select({
            id: schema.course.id,
            slug: schema.course.slug,
            levelScale: schema.course.levelScale,
          })
          .from(schema.course);
        const { courses, decks, words } = parseContentFiles(
          files,
          new Map(existing.map((c) => [c.slug, c.levelScale])),
        );
        const courseIds = new Map(existing.map((c) => [c.slug, c.id]));

        for (const input of courses) {
          if (courseIds.has(input.slug)) {
            summary.courses.skipped.push(input.slug);
            continue;
          }
          const [course] = await tx
            .insert(schema.course)
            .values({ ...input, createdAt: now })
            .returning({ id: schema.course.id });
          courseIds.set(input.slug, course.id);
          summary.courses.created++;
        }

        for (const input of decks) {
          const [deck] = await tx
            .insert(schema.deck)
            .values({
              kind: "curated",
              slug: input.slug,
              courseId: courseIds.get(input.course)!,
              level: input.level,
              topicKey: input.topic,
              state: "published",
              createdAt: now,
              updatedAt: now,
            })
            // Skips a Deck whose slug, or level and Topic, is taken.
            .onConflictDoNothing()
            .returning({ id: schema.deck.id });
          if (!deck) {
            summary.decks.skipped.push(input.slug);
            continue;
          }
          summary.decks.created++;

          for (const [position, content] of input.words.entries()) {
            const word = await libraryWordFor(content);
            await tx
              .insert(schema.deckWord)
              .values({ deckId: deck.id, wordId: word.id, position });
          }
        }

        for (const input of words) {
          for (const content of input.words) await libraryWordFor(content);
        }

        /**
         * The Library Word with the term and part of speech of `content`,
         * left as it is, or else a new one made of `content`.
         */
        async function libraryWordFor(content: LibraryWordInput) {
          const term = normalizeTerm(content.term);
          const same = await sameLibraryWord(tx, term, content.partOfSpeech);
          if (same) {
            summary.words.reused++;
            return same;
          }
          const [word] = await tx
            .insert(schema.word)
            .values({
              ...content,
              term,
              definition: tidyLine(content.definition ?? ""),
              definitionTranslation: tidyLine(content.definitionTranslation ?? ""),
              createdAt: now,
              updatedAt: now,
            })
            .returning({ id: schema.word.id });
          summary.words.created++;
          return word;
        }
      });

      return summary;
    },

    /**
     * Published Curated Decks with their number of Words, in the order of
     * listDecks: every one, or those of one Course, and of one level on its
     * scale.
     */
    listCuratedDecks: (filter: CuratedDeckFilter = {}) =>
      listDecks(deps, publishedDecks(filter)),

    /**
     * The published Curated Decks of the Course `filter.course`, of every
     * level or of `filter.level`, in a group for each Vocabulary Topic they
     * have, in VOCABULARY_TOPICS order; each group's Decks come easiest
     * level first. A Topic with no such Deck has no group.
     */
    async curatedDeckGroups(
      filter: CuratedDeckFilter & { course: string },
    ): Promise<CuratedDeckGroup[]> {
      const groups: CuratedDeckGroup[] = [];
      // listDecks gives the Decks of one Topic together, in Topic order.
      for (const deck of await listDecks(deps, publishedDecks(filter))) {
        const last = groups.at(-1);
        if (last?.topic.key === deck.topic.key) last.decks.push(deck);
        else groups.push({ topic: deck.topic, decks: [deck] });
      }
      return groups;
    },

    /**
     * The ids of the Words of the published Curated Deck `slug` that the
     * Learner has Cards for, learned through this Deck or another one.
     */
    async learnedWordIds(learnerId: string, slug: string): Promise<string[]> {
      const rows = await db
        .select({ wordId: schema.card.wordId })
        .from(schema.deck)
        .innerJoin(schema.deckWord, eq(schema.deckWord.deckId, schema.deck.id))
        .innerJoin(
          schema.card,
          and(
            eq(schema.card.wordId, schema.deckWord.wordId),
            eq(schema.card.learnerId, learnerId),
          ),
        )
        .where(
          and(
            eq(schema.deck.kind, "curated"),
            eq(schema.deck.slug, slug),
            eq(schema.deck.state, "published"),
          ),
        )
        .orderBy(asc(schema.deckWord.position));
      return rows.map((r) => r.wordId);
    },

    /**
     * How many Words of each published Curated Deck matching `filter` the
     * Learner has Cards for, by the Deck's slug, as learnedWordIds counts
     * them. Decks with none are left out.
     */
    async learnedWordCounts(
      learnerId: string,
      filter: CuratedDeckFilter,
    ): Promise<Record<string, number>> {
      const rows = await db
        .select({ slug: schema.deck.slug, learned: count() })
        .from(schema.deck)
        .innerJoin(schema.course, eq(schema.course.id, schema.deck.courseId))
        .innerJoin(schema.deckWord, eq(schema.deckWord.deckId, schema.deck.id))
        .where(
          and(
            eq(schema.deck.kind, "curated"),
            publishedDecks(filter),
            knowsWord(learnerId, schema.deckWord.wordId),
          ),
        )
        .groupBy(schema.deck.id);
      return Object.fromEntries(rows.map((r) => [r.slug!, r.learned]));
    },

    /** A published Curated Deck with its Words, in Deck order. */
    async getCuratedDeck(slug: string): Promise<CuratedDeck | null> {
      const [deck] = await db
        .select({
          id: schema.deck.id,
          topicKey: schema.deck.topicKey,
          level: schema.deck.level,
          courseSlug: schema.course.slug,
          courseTitle: schema.course.title,
          levelScale: schema.course.levelScale,
        })
        .from(schema.deck)
        .innerJoin(schema.course, eq(schema.course.id, schema.deck.courseId))
        .where(
          and(
            eq(schema.deck.kind, "curated"),
            eq(schema.deck.slug, slug),
            eq(schema.deck.state, "published"),
          ),
        );
      if (!deck) return null;

      const words = await db
        .select(libraryWordFields)
        .from(schema.deckWord)
        .innerJoin(schema.word, eq(schema.word.id, schema.deckWord.wordId))
        .where(eq(schema.deckWord.deckId, deck.id))
        .orderBy(asc(schema.deckWord.position));

      return {
        slug,
        course: {
          slug: deck.courseSlug,
          title: deck.courseTitle,
          levelScale: deck.levelScale,
        },
        level: deck.level,
        topic: deckTopic(deck.topicKey),
        words,
      };
    },
  };
}

/**
 * Checks `details` against the Course `course`, whose level scale is
 * `levelScale`: a level off the scale throws LevelNotOnScaleError, and a
 * Topic key not on VOCABULARY_TOPICS an Error.
 */
function checkDetails(
  course: { slug: string; levelScale: keyof typeof LEVEL_SCALES },
  details: CuratedDeckDetails,
): CuratedDeckDetails {
  const levels: readonly string[] = LEVEL_SCALES[course.levelScale];
  if (!levels.includes(details.level)) {
    throw new LevelNotOnScaleError(details.level, course.slug);
  }
  if (!vocabularyTopic(details.topicKey)) {
    throw new Error(`No Vocabulary Topic "${details.topicKey}"`);
  }
  return { level: details.level, topicKey: details.topicKey };
}

/**
 * `error`, or DeckTopicTakenError when it is the Course's level and Topic
 * that clash. A slug taken by a Deck written at the same moment stays the
 * error it is.
 */
function topicTakenOr(error: unknown): unknown {
  return isUniqueViolation(error, "deck_course_id_level_topic_key_unique")
    ? new DeckTopicTakenError()
    : error;
}

/**
 * Curated Deck actions only an Operator may take. Reached through asOperator.
 */
export function curatedDeckEditing(deps: CoreDeps) {
  const { db, clock } = deps;

  /** The Curated Deck `slug` moved to `state`, if it is now in one of `from`. */
  async function moveDeck(
    slug: string,
    from: DeckState[],
    state: DeckState,
  ): Promise<void> {
    const [deck] = await db
      .select({ id: schema.deck.id, state: schema.deck.state })
      .from(schema.deck)
      .where(and(eq(schema.deck.kind, "curated"), eq(schema.deck.slug, slug)));
    if (!deck) throw new Error(`No Curated Deck "${slug}"`);
    if (deck.state === state) return;
    if (!from.includes(deck.state)) {
      throw new Error(`Curated Deck "${slug}" is ${deck.state}, not ${from.join(" or ")}`);
    }
    await db
      .update(schema.deck)
      .set({ state, updatedAt: clock.now() })
      .where(eq(schema.deck.id, deck.id));
  }

  return {
    /**
     * Curated Decks whatever their state, with their number of Words, in the
     * order of listDecks: every one, or those of one Course.
     */
    listCuratedDecks: (filter: { course?: string } = {}) =>
      listDecks(
        deps,
        filter.course === undefined
          ? undefined
          : eq(schema.course.slug, filter.course),
      ),

    /** The Curated Deck `slug` whatever its state, or null when there is none. */
    async getCuratedDeckSummary(slug: string): Promise<CuratedDeckSummary | null> {
      const [deck] = await listDecks(deps, eq(schema.deck.slug, slug));
      return deck ?? null;
    },

    /**
     * Creates a draft Curated Deck with no Words in the Course `courseSlug`,
     * and returns its slug, made from its level and Topic and kept when they
     * change. Learners do not see it until it is published. Throws
     * DeckTopicTakenError when the Course has a Deck of its level and Topic.
     */
    async createDraftDeck(
      courseSlug: string,
      details: CuratedDeckDetails,
    ): Promise<string> {
      const [course] = await db
        .select({
          id: schema.course.id,
          slug: schema.course.slug,
          levelScale: schema.course.levelScale,
        })
        .from(schema.course)
        .where(eq(schema.course.slug, courseSlug));
      if (!course) throw new Error(`No Course "${courseSlug}"`);
      const checked = checkDetails(course, details);
      const slug = await freeSlug(
        db,
        schema.deck,
        schema.deck.slug,
        `${checked.level} ${checked.topicKey}`,
        "bo-tu",
      );
      const now = clock.now();
      await db
        .insert(schema.deck)
        .values({
          kind: "curated",
          slug,
          courseId: course.id,
          state: "draft",
          ...checked,
          createdAt: now,
          updatedAt: now,
        })
        .catch((error: unknown) => {
          throw topicTakenOr(error);
        });
      return slug;
    },

    /**
     * Changes the level and Vocabulary Topic of the Curated Deck `slug`,
     * whatever its state. Throws DeckTopicTakenError when another Deck of
     * its Course has them.
     */
    async editCuratedDeck(
      slug: string,
      details: CuratedDeckDetails,
    ): Promise<void> {
      const [deck] = await db
        .select({
          id: schema.deck.id,
          courseSlug: schema.course.slug,
          levelScale: schema.course.levelScale,
        })
        .from(schema.deck)
        .innerJoin(schema.course, eq(schema.course.id, schema.deck.courseId))
        .where(and(eq(schema.deck.kind, "curated"), eq(schema.deck.slug, slug)));
      if (!deck) throw new Error(`No Curated Deck "${slug}"`);
      const checked = checkDetails(
        { slug: deck.courseSlug, levelScale: deck.levelScale },
        details,
      );
      await db
        .update(schema.deck)
        .set({ ...checked, updatedAt: clock.now() })
        .where(eq(schema.deck.id, deck.id))
        .catch((error: unknown) => {
          throw topicTakenOr(error);
        });
    },

    /** Publishes the draft or hidden Curated Deck `slug` for Learners. */
    publishCuratedDeck: (slug: string) =>
      moveDeck(slug, ["draft", "hidden"], "published"),

    /** Hides the published Curated Deck `slug` from its Course. */
    hideCuratedDeck: (slug: string) => moveDeck(slug, ["published"], "hidden"),

    /**
     * Deletes the draft Curated Deck `slug`. Its Words stay in the Word
     * Library. A Deck that was ever published is hidden instead, so this
     * throws for one that is not a draft; one that is gone already is left
     * as it is.
     */
    async deleteDraftDeck(slug: string): Promise<void> {
      const deleted = await db
        .delete(schema.deck)
        .where(
          and(
            eq(schema.deck.kind, "curated"),
            eq(schema.deck.slug, slug),
            eq(schema.deck.state, "draft"),
          ),
        )
        .returning({ id: schema.deck.id });
      if (deleted.length > 0) return;
      const [deck] = await db
        .select({ state: schema.deck.state })
        .from(schema.deck)
        .where(and(eq(schema.deck.kind, "curated"), eq(schema.deck.slug, slug)));
      // A Deck already gone is fine: the Operator may confirm twice.
      if (deck) {
        throw new Error(`Curated Deck "${slug}" is ${deck.state}, not draft`);
      }
    },
  };
}
