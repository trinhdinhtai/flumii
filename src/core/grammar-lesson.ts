import { createHash } from "node:crypto";
import { and, asc, count, eq, isNull, max } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { Accent, CoreDeps, Db } from ".";
import { freeSlug, tidyLine, tidyTitle } from "./content-text";
import { TtsNotConfiguredError } from "./dictation-line-audio";
import { exampleParts, spokenExample, tidyExplanation } from "./grammar-text";
import { ACCENTS } from "./word-audio";

/** The CEFR levels a Grammar Lesson may be at, easiest first. */
export const GRAMMAR_LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export type GrammarLevel = (typeof GRAMMAR_LEVELS)[number];

export type GrammarLessonState = "draft" | "published" | "hidden";

/** What an Operator names a Grammar Lesson by. */
export type GrammarLessonDetails = { title: string; level: GrammarLevel };

/** An example sentence of a Grammar Lesson as an Operator writes it. */
export type GrammarExampleInput = {
  /** The English, with the words the lesson is about between `**`. */
  english: string;
  vietnamese: string;
};

/** Everything an Operator writes for a Grammar Lesson, saved in one go. */
export type GrammarLessonInput = GrammarLessonDetails & {
  explanation: string;
  examples: readonly GrammarExampleInput[];
};

/** An example sentence as an Operator reads it, with its audio URLs, null until made. */
export type GrammarExample = GrammarExampleInput & {
  position: number;
  audioUk: string | null;
  audioUs: string | null;
};

export type GrammarLessonSummary = {
  id: string;
  slug: string;
  title: string;
  level: GrammarLevel;
  state: GrammarLessonState;
  exampleCount: number;
};

export type GrammarLesson = {
  id: string;
  slug: string;
  title: string;
  level: GrammarLevel;
  state: GrammarLessonState;
  explanation: string;
  examples: GrammarExample[];
};

const EXAMPLE_PARTS = ["english", "vietnamese", "audioUk", "audioUs"] as const;
/** A part of an example sentence a published Grammar Lesson needs. */
export type GrammarExamplePart = (typeof EXAMPLE_PARTS)[number];

/** Why a Grammar Lesson cannot be published yet. */
export type GrammarPublishBlocker =
  | { kind: "no-explanation" }
  | { kind: "no-examples" }
  | { kind: "incomplete-example"; position: number; missing: GrammarExamplePart[] };

export type GrammarPublishResult =
  | { published: true }
  | { published: false; reasons: GrammarPublishBlocker[] };

/** An example sentence's audio in one accent that could not be made. */
export type GrammarAudioFailure = { position: number; accent: Accent };

/** How a run of generateGrammarAudio went. */
export type GrammarAudioRun = { made: number; failed: GrammarAudioFailure[] };

/** Thrown when example sentences, at `positions`, have `**` marks that are not paired. */
export class GrammarExampleError extends Error {
  constructor(public readonly positions: number[]) {
    super(`The bold marks of example sentences ${positions.join(", ")} are not paired`);
    this.name = "GrammarExampleError";
  }
}

/** Thrown when a change only a draft allows is asked of a published or hidden Grammar Lesson. */
export class GrammarLessonNotDraftError extends Error {
  constructor() {
    super("Only a draft Grammar Lesson can be changed this way");
    this.name = "GrammarLessonNotDraftError";
  }
}

/** Grammar Lesson actions only an Operator may take. Reached through asOperator. */
export function grammarLessonEditing({ db, clock, wordAudio }: CoreDeps) {
  return {
    /** Creates an empty draft Grammar Lesson at the end of its level. Returns its id and slug. */
    async createGrammarLesson(input: GrammarLessonDetails): Promise<{ id: string; slug: string }> {
      const details = checkDetails(input);
      return db.transaction(async (tx) => {
        const [created] = await tx
          .insert(schema.grammarLesson)
          .values({
            ...details,
            slug: await lessonSlug(tx, details),
            position: await endOfLevel(tx, details.level),
            state: "draft",
            source: "operator",
            explanation: "",
            createdAt: clock.now(),
          })
          .returning({ id: schema.grammarLesson.id, slug: schema.grammarLesson.slug });
        return created;
      });
    },

    /**
     * Saves everything of the draft `id` at once. Blank text is kept: it
     * only stops the draft being published. An example keeps its audio
     * while it says the same words, wherever it moves; one that says
     * other words has none. A new level puts the lesson at its end, and a
     * new title or level gives it a new slug. Throws GrammarExampleError
     * when an example's `**` marks are not paired.
     */
    async saveGrammarLesson(id: string, input: GrammarLessonInput): Promise<void> {
      const details = checkDetails(input);
      const examples = checkExamples(input.examples);
      await db.transaction(async (tx) => {
        const old = await requireDraft(tx, id);
        const moved = old.level !== details.level;
        let slug = old.slug;
        if (moved || old.title !== details.title) {
          // Its own slug must not count as taken.
          await tx.update(schema.grammarLesson).set({ slug: id }).where(eq(schema.grammarLesson.id, id));
          slug = await lessonSlug(tx, details);
        }
        await tx
          .update(schema.grammarLesson)
          .set({
            ...details,
            slug,
            explanation: tidyExplanation(input.explanation),
            ...(moved && { position: await endOfLevel(tx, details.level) }),
          })
          .where(eq(schema.grammarLesson.id, id));

        const heard = new Map(
          (await readExamples(tx, id)).map((e) => [
            spokenExample(e.english),
            { audioUk: e.audioUk, audioUs: e.audioUs },
          ]),
        );
        await tx.delete(schema.grammarExample).where(eq(schema.grammarExample.lessonId, id));
        if (examples.length === 0) return;
        await tx.insert(schema.grammarExample).values(
          examples.map((example, position) => ({
            ...example,
            ...heard.get(spokenExample(example.english)),
            lessonId: id,
            position,
          })),
        );
      });
    },

    /**
     * Speaks and stores, in both accents, the audio the examples of the
     * draft `id` are missing, and counts the files it saved. An example
     * with no English yet is left for later. One that fails is logged,
     * listed and left without audio, so the next run tries it again.
     * Throws TtsNotConfiguredError when no TTS is set up.
     */
    async generateGrammarAudio(id: string): Promise<GrammarAudioRun> {
      if (!wordAudio) throw new TtsNotConfiguredError();
      const [lesson] = await db
        .select({ state: schema.grammarLesson.state })
        .from(schema.grammarLesson)
        .where(eq(schema.grammarLesson.id, id));
      if (!lesson) throw new Error(`No Grammar Lesson "${id}"`);
      if (lesson.state !== "draft") throw new GrammarLessonNotDraftError();

      const rows = await db
        .select()
        .from(schema.grammarExample)
        .where(eq(schema.grammarExample.lessonId, id))
        .orderBy(asc(schema.grammarExample.position));
      const jobs = rows.flatMap((example) =>
        example.english
          ? ACCENTS.filter((accent) => example[AUDIO_COLUMN[accent]] === null).map((accent) => ({ example, accent }))
          : [],
      );
      // A lesson has a few dozen files at most, so they are made all at once.
      const outcomes = await Promise.all(
        jobs.map(async ({ example, accent }): Promise<"made" | "skipped" | GrammarAudioFailure> => {
          const spoken = spokenExample(example.english);
          try {
            const url = await wordAudio.store.put(
              audioKey(spoken, accent),
              await wordAudio.synthesizer.speak(spoken, accent),
            );
            // Skipped when an Operator changed the example meanwhile.
            const saved = await db
              .update(schema.grammarExample)
              .set({ [AUDIO_COLUMN[accent]]: url })
              .where(
                and(
                  eq(schema.grammarExample.id, example.id),
                  eq(schema.grammarExample.english, example.english),
                  isNull(schema.grammarExample[AUDIO_COLUMN[accent]]),
                ),
              )
              .returning({ id: schema.grammarExample.id });
            return saved.length > 0 ? "made" : "skipped";
          } catch (error) {
            console.error(`No ${accent} audio for example sentence "${spoken}":`, error);
            return { position: example.position, accent };
          }
        }),
      );
      return {
        made: outcomes.filter((outcome) => outcome === "made").length,
        failed: outcomes.filter((outcome) => typeof outcome === "object"),
      };
    },

    /**
     * Publishes the draft or hidden Grammar Lesson `id` when it has an
     * explanation and at least one example, each with its English,
     * translation and audio in both accents. Otherwise returns every
     * reason it cannot be published yet. A published lesson stays as it is.
     */
    async publishGrammarLesson(id: string): Promise<GrammarPublishResult> {
      return db.transaction(async (tx) => {
        // Locked so the draft cannot change while it is checked.
        const [row] = await tx
          .select({
            state: schema.grammarLesson.state,
            explanation: schema.grammarLesson.explanation,
            publishedAt: schema.grammarLesson.publishedAt,
          })
          .from(schema.grammarLesson)
          .where(eq(schema.grammarLesson.id, id))
          .for("update");
        if (!row) throw new Error(`No Grammar Lesson "${id}"`);
        if (row.state === "published") return { published: true };

        const reasons = publishBlockers(row.explanation, await readExamples(tx, id));
        if (reasons.length > 0) return { published: false, reasons };
        await tx
          .update(schema.grammarLesson)
          // Published again after hiding, it keeps the date it was first published.
          .set({ state: "published", publishedAt: row.publishedAt ?? clock.now() })
          .where(eq(schema.grammarLesson.id, id));
        return { published: true };
      });
    },

    /** Every Grammar Lesson, by level, then in the order an Operator set. */
    async listGrammarLessons(): Promise<GrammarLessonSummary[]> {
      return db
        .select({
          id: schema.grammarLesson.id,
          slug: schema.grammarLesson.slug,
          title: schema.grammarLesson.title,
          level: schema.grammarLesson.level,
          state: schema.grammarLesson.state,
          exampleCount: count(schema.grammarExample.id),
        })
        .from(schema.grammarLesson)
        .leftJoin(schema.grammarExample, eq(schema.grammarExample.lessonId, schema.grammarLesson.id))
        .groupBy(schema.grammarLesson.id)
        .orderBy(asc(schema.grammarLesson.level), asc(schema.grammarLesson.position));
    },

    /** The Grammar Lesson `id` with its examples in order, or null when there is none. */
    async getGrammarLesson(id: string): Promise<GrammarLesson | null> {
      const [row] = await db
        .select({
          id: schema.grammarLesson.id,
          slug: schema.grammarLesson.slug,
          title: schema.grammarLesson.title,
          level: schema.grammarLesson.level,
          state: schema.grammarLesson.state,
          explanation: schema.grammarLesson.explanation,
        })
        .from(schema.grammarLesson)
        .where(eq(schema.grammarLesson.id, id));
      if (!row) return null;
      return { ...row, examples: await readExamples(db, id) };
    },
  };
}

const AUDIO_COLUMN = { uk: "audioUk", us: "audioUs" } as const;

/**
 * Where the audio of `spoken` in `accent` is stored. The text is hashed
 * exactly as written: letter case and punctuation change how TTS says it.
 */
function audioKey(spoken: string, accent: Accent): string {
  const hash = createHash("sha256").update(spoken).digest("hex");
  return `grammar/${accent}/${hash}.mp3`;
}

/** Why a Grammar Lesson with `explanation` and `examples` cannot be published yet. */
function publishBlockers(explanation: string, examples: GrammarExample[]): GrammarPublishBlocker[] {
  const reasons: GrammarPublishBlocker[] = [];
  if (!explanation) reasons.push({ kind: "no-explanation" });
  if (examples.length === 0) reasons.push({ kind: "no-examples" });
  for (const example of examples) {
    const missing = EXAMPLE_PARTS.filter((part) => !example[part]);
    if (missing.length > 0) reasons.push({ kind: "incomplete-example", position: example.position, missing });
  }
  return reasons;
}

function checkDetails(input: GrammarLessonDetails): GrammarLessonDetails {
  if (!GRAMMAR_LEVELS.includes(input.level)) throw new Error(`No grammar level "${input.level}"`);
  return { title: tidyTitle(input.title), level: input.level };
}

/** `examples` tidied. Throws GrammarExampleError listing those whose marks are not paired. */
export function checkExamples(examples: readonly GrammarExampleInput[]): GrammarExampleInput[] {
  const tidied = examples.map(({ english, vietnamese }) => ({
    english: tidyLine(english),
    vietnamese: tidyLine(vietnamese),
  }));
  const unpaired = tidied.flatMap(({ english }, i) => (exampleParts(english) ? [] : [i]));
  if (unpaired.length > 0) throw new GrammarExampleError(unpaired);
  return tidied;
}

/**
 * The draft `id`. Throws unless it is one. Call it in a transaction: it
 * locks the lesson so it cannot be published while the draft changes.
 */
async function requireDraft(db: Db, id: string) {
  const [row] = await db
    .select({
      state: schema.grammarLesson.state,
      slug: schema.grammarLesson.slug,
      title: schema.grammarLesson.title,
      level: schema.grammarLesson.level,
    })
    .from(schema.grammarLesson)
    .where(eq(schema.grammarLesson.id, id))
    .for("update");
  if (!row) throw new Error(`No Grammar Lesson "${id}"`);
  if (row.state !== "draft") throw new GrammarLessonNotDraftError();
  return row;
}

/**
 * A slug for a lesson named `details`: its title and level, so the same
 * grammar point at two levels reads apart, as "thi-hien-tai-don-a1".
 */
export function lessonSlug(db: Db, details: GrammarLessonDetails) {
  return freeSlug(
    db,
    schema.grammarLesson,
    schema.grammarLesson.slug,
    `${details.title} ${details.level}`,
    "bai-ngu-phap",
  );
}

/** The position after every lesson of `level`. */
export async function endOfLevel(db: Db, level: GrammarLevel): Promise<number> {
  const [row] = await db
    .select({ last: max(schema.grammarLesson.position) })
    .from(schema.grammarLesson)
    .where(eq(schema.grammarLesson.level, level));
  return (row?.last ?? -1) + 1;
}

async function readExamples(db: Db, lessonId: string): Promise<GrammarExample[]> {
  return db
    .select({
      position: schema.grammarExample.position,
      english: schema.grammarExample.english,
      vietnamese: schema.grammarExample.vietnamese,
      audioUk: schema.grammarExample.audioUk,
      audioUs: schema.grammarExample.audioUs,
    })
    .from(schema.grammarExample)
    .where(eq(schema.grammarExample.lessonId, lessonId))
    .orderBy(asc(schema.grammarExample.position));
}
