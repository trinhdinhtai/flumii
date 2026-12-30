import { randomUUID } from "node:crypto";
import { openAsBlob } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { fuzzystrmatch } from "@electric-sql/pglite/contrib/fuzzystrmatch";
import { and, eq, isNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { inject, onTestFinished } from "vitest";
import * as schema from "@flumii/db/schema";
import { createCore, type Accent, type Clock } from ".";
import type { AvatarStore } from "./avatar";
import {
  DEFINITION_FIELDS,
  deckFileWord,
  type ContentFile,
  type LibraryWordInput,
} from "./curated-deck-file";
import { RUN_EXERCISES } from "./grammar-draw";
import type { GrammarExerciseInput } from "./grammar-lesson";
import type { GrammarRunToDo } from "./grammar-run";
import { setOperator } from "./operator";
import { VOCABULARY_TOPICS } from "./vocabulary-topic";
import type { DictationVoice } from "./dictation-lesson";
import { NARRATOR, type DictationWriter, type WrittenDictationLesson } from "./dictation-writer";
import type { PassageWriter, SentencePair } from "./passage-writer";
import type { WordAudio } from "./word-audio";
import type { DefinitionWriter } from "./word-definition";
import type { WordDraft, WordDraftRequest, WordWriter } from "./word-writer";
import type { WritingPromptRequest, WritingPromptWriter, WrittenWritingPrompt } from "./writing-prompt-writer";

/** A clock tests can move forward. */
export type TestClock = Clock & { set(date: Date): void };

function createTestClock(start: Date): TestClock {
  let current = start;
  return {
    now: () => new Date(current),
    set: (date) => {
      current = date;
    },
  };
}

/**
 * The core wired to an in-memory PGlite database of its own, migrated with
 * the real Drizzle migrations (testing-database.ts), plus an injectable clock.
 * Call it within a test: the database closes when that test finishes.
 */
export async function createTestCore({
  now,
  passageWriter,
  dictationWriter,
  writingPromptWriter,
  wordAudio,
  definitionWriter,
  wordWriter,
  avatarStore,
}: {
  now: Date;
  passageWriter?: PassageWriter;
  dictationWriter?: DictationWriter;
  writingPromptWriter?: WritingPromptWriter;
  wordAudio?: WordAudio;
  definitionWriter?: DefinitionWriter;
  wordWriter?: WordWriter;
  avatarStore?: AvatarStore;
}) {
  defaultTopics = 0;
  const loadDataDir = await openAsBlob(inject("migratedDatabase"));
  const client = new PGlite({ extensions: { fuzzystrmatch }, loadDataDir });
  onTestFinished(() => client.close());
  const db = drizzle({ client, schema });
  const clock = createTestClock(now);

  /**
   * Stands in for Better Auth creating a user on first sign-in. Without a
   * name it is blank, as signing in by email link leaves it; `image` is
   * the picture Google gives.
   */
  async function signUp(email: string, name = "", image: string | null = null) {
    const id = randomUUID();
    await db.insert(schema.user).values({ id, email, name, image });
    return id;
  }

  /** Stands in for Better Auth starting a session when the user signs in, now. */
  async function signIn(userId: string) {
    const now = clock.now();
    await db.insert(schema.session).values({
      id: randomUUID(),
      token: randomUUID(),
      userId,
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(now.getTime() + 30 * 24 * 3600 * 1000),
    });
  }

  /** Stands in for the Learner choosing their timezone in settings. */
  async function setTimezone(learnerId: string, timezone: string) {
    await db
      .update(schema.learner)
      .set({ timezone })
      .where(eq(schema.learner.id, learnerId));
  }

  /**
   * Stands in for learning done before XP existed: forgets every lá the
   * Learners have earned, keeping what they learned.
   */
  const forgetXp = () => db.delete(schema.xpEntry);

  /**
   * Leaves the Grammar Highlights of every Dictation Lesson as if they had
   * not come from a file.
   */
  const forgetGrammarFill = () => db.update(schema.dictationLesson).set({ grammarFilled: false });

  /** Stands in for scripts/set-operator.ts. */
  const setOperatorFlag = (email: string, isOperator: boolean) =>
    setOperator(db, email, isOperator);

  const core = createCore({
    db,
    clock,
    passageWriter,
    dictationWriter,
    writingPromptWriter,
    wordAudio,
    definitionWriter,
    wordWriter,
    avatarStore,
  });

  /** The actions of a new Operator account, for tests that need content set up. */
  async function signInOperator() {
    const email = `op-${randomUUID()}@example.com`;
    const userId = await signUp(email);
    await setOperator(db, email, true);
    return core.asOperator(userId);
  }

  /** Imports deck files into the test Course, as scripts/import-decks.ts does. */
  const importDecks = (...decks: ContentFile[]) =>
    core.importContent({ courses: [courseFile()], decks });

  /**
   * Stands in for Library Words imported before every one needed a
   * Definition (#153): clears `fields` of the Library Word `term`.
   */
  async function clearDefinition(
    term: string,
    fields: readonly (typeof DEFINITION_FIELDS)[number][] = DEFINITION_FIELDS,
  ) {
    await db
      .update(schema.word)
      .set(Object.fromEntries(fields.map((field) => [field, ""])))
      .where(and(eq(schema.word.term, term), isNull(schema.word.learnerId)));
  }

  /**
   * Stands in for a database whose collation is "C", as production's is:
   * there lower() leaves every letter but A to Z as it is, so "Đ" stays "Đ".
   */
  const useCCollationForLessonTitles = () =>
    db.execute(sql`alter table ${schema.dictationLesson} alter column title type text collate "C"`);

  return {
    core,
    clock,
    signUp,
    signIn,
    useCCollationForLessonTitles,
    setTimezone,
    forgetXp,
    forgetGrammarFill,
    clearDefinition,
    signInOperator,
    setOperator: setOperatorFlag,
    importDecks,
  };
}

/**
 * `exercises` with easy gap exercises added, so that the bank has as many
 * as a Grammar Run. When all are easy, every run then draws the whole bank.
 */
export function fullBank(exercises: readonly GrammarExerciseInput[]): GrammarExerciseInput[] {
  const fillers = Array.from({ length: Math.max(0, RUN_EXERCISES - exercises.length) }, (_, i) => ({
    kind: "gap" as const,
    prompt: `Filler ${i + 1} ___.`,
    answers: ["right"],
    explanation: "Vì vậy.",
  }));
  return [...exercises, ...fillers];
}

/** `run` with its exercises in the order `exercises` has them, by their prompts, and any other after them. */
export function inOrderOf(exercises: readonly { prompt: string }[], run: GrammarRunToDo): GrammarRunToDo {
  const place = new Map(exercises.map(({ prompt }, i) => [prompt, i]));
  const at = ({ prompt }: { prompt: string }) => place.get(prompt) ?? exercises.length;
  return { ...run, exercises: run.exercises.toSorted((a, b) => at(a) - at(b)) };
}

/** A Word as a deck file lists it, with content made up from its term. */
export function wordInput(term: string, overrides: Record<string, string> = {}) {
  return {
    term,
    partOfSpeech: "n",
    meaning: `nghĩa của ${term}`,
    ipaUk: `/${term}/`,
    ipaUs: `/${term}-us/`,
    example: `This is the ${term}.`,
    exampleTranslation: `Đây là ${term}.`,
    definition: `a word for ${term}`,
    definitionTranslation: `một từ chỉ ${term}`,
    ...overrides,
  };
}

export type { ContentFile };

/** A course file; by default the TOEIC Course test Decks go in. */
export function courseFile(
  slug = "toeic",
  overrides: Record<string, unknown> = {},
): ContentFile {
  return {
    source: `courses/${slug}.json`,
    content: { slug, title: slug.toUpperCase(), levelScale: "toeic", ...overrides },
  };
}

/** How many deck files have taken a default Topic since the last test core. */
let defaultTopics = 0;

/**
 * A deck file for the Curated Deck `slug` holding `terms`, in order. Unless
 * `overrides` gives one, its Topic is the next one from the end of
 * VOCABULARY_TOPICS, counted afresh for each test core, so up to 21 test
 * Decks of one level differ and rarely meet a Topic a test picks.
 */
export function deckFile(
  slug: string,
  terms: string[] = ["agenda"],
  overrides: Record<string, unknown> = {},
): ContentFile {
  const n = VOCABULARY_TOPICS.length;
  const topic = VOCABULARY_TOPICS[n - 1 - (defaultTopics++ % n)].key;
  const content = {
    slug,
    course: "toeic",
    level: "550-784",
    topic,
    words: terms.map((term) => wordInput(term)),
    ...overrides,
  };
  return {
    source: `decks/${slug}.json`,
    content: { ...content, words: inDeckFile(content.words as object[]) },
  };
}

/**
 * Words given as LibraryWordInput, as a deck file writes them (see
 * deckFileWord); anything else in them, right or wrong, is kept.
 */
export function inDeckFile(words: object[]): unknown[] {
  return words.map((w) => deckFileWord(w as LibraryWordInput));
}

type WriteBrief = Parameters<PassageWriter["writePassage"]>[0];
type PlanBrief = Parameters<PassageWriter["planScenarios"]>[0];

/**
 * A PassageWriter that answers without AI. By default it plans "Tình huống
 * 1", "Tình huống 2"… and writes the fewest Sentences asked for; `scenarios`
 * and `write` change that, returning an Error to make the call fail. Every
 * call is kept in `calls`. Each Passage is expected to cost 0.01 USD to
 * write; planning costs 0.001 and writing 0.01.
 */
export function createFakePassageWriter({
  scenarios = (count) =>
    Array.from({ length: count }, (_, i) => `Tình huống ${i + 1}`),
  write = (brief) =>
    Array.from({ length: brief.sentences.min }, (_, i) => ({
      english: `Sentence ${i + 1} of ${brief.scenario}.`,
      vietnamese: `Câu ${i + 1} của ${brief.scenario}.`,
    })),
}: {
  scenarios?: (count: number) => string[] | Error;
  write?: (brief: WriteBrief, attempt: number) => SentencePair[] | Error;
} = {}) {
  const calls: (
    | ({ kind: "plan" } & PlanBrief)
    | ({ kind: "write" } & WriteBrief)
  )[] = [];
  const attempts = new Map<string, number>();
  const writer: PassageWriter & { calls: typeof calls } = {
    calls,
    estimateCost: (_brief, count) => 0.01 * count,
    async planScenarios(brief) {
      calls.push({ kind: "plan", ...brief });
      const result = scenarios(brief.count);
      if (result instanceof Error) throw result;
      return { result, costUsd: 0.001 };
    },
    async writePassage(brief) {
      calls.push({ kind: "write", ...brief });
      const attempt = (attempts.get(brief.scenario) ?? 0) + 1;
      attempts.set(brief.scenario, attempt);
      const result = write(brief, attempt);
      if (result instanceof Error) throw result;
      return { result, costUsd: 0.01 };
    },
  };
  return writer;
}

type LessonBrief = Parameters<DictationWriter["writeLesson"]>[0];
type DictationPlanBrief = Parameters<DictationWriter["planScenarios"]>[0];

/**
 * A DictationWriter that answers without AI. By default it plans "Tình
 * huống 1", "Tình huống 2"… and writes the fewest lines asked for, titled
 * after the situation: "Line 1 of Tình huống 1." and so on, said in turn by
 * Anna and Ben in a conversation and by the NARRATOR otherwise. `scenarios`
 * and `write` change that, returning an Error to make the call fail. Every
 * call is kept in `calls`. Each Dictation Lesson is expected to cost 0.02
 * USD to write; planning costs 0.001 and writing 0.02.
 */
export function createFakeDictationWriter({
  scenarios = (count) =>
    Array.from({ length: count }, (_, i) => `Tình huống ${i + 1}`),
  write = (brief) => fakeDictationLesson(brief),
}: {
  scenarios?: (count: number) => string[] | Error;
  write?: (brief: LessonBrief, attempt: number) => WrittenDictationLesson | Error;
} = {}) {
  const calls: (
    | ({ kind: "plan" } & DictationPlanBrief)
    | ({ kind: "write" } & LessonBrief)
  )[] = [];
  const attempts = new Map<string, number>();
  const writer: DictationWriter & { calls: typeof calls } = {
    calls,
    estimateCost: (_brief, count) => 0.02 * count,
    async planScenarios(brief) {
      calls.push({ kind: "plan", ...brief });
      const result = scenarios(brief.count);
      if (result instanceof Error) throw result;
      return { result, costUsd: 0.001 };
    },
    async writeLesson(brief) {
      calls.push({ kind: "write", ...brief });
      const attempt = (attempts.get(brief.scenario) ?? 0) + 1;
      attempts.set(brief.scenario, attempt);
      const result = write(brief, attempt);
      if (result instanceof Error) throw result;
      return { result, costUsd: 0.02 };
    },
  };
  return writer;
}

/**
 * A WritingPromptWriter that answers without AI. By default it writes the
 * prompts asked for: "Prompt 1 about du-lich." and so on, with two ideas
 * and two useful words when hints are asked for and none otherwise.
 * `write` changes that, returning an Error to make the call fail. Every
 * call is kept in `calls`. Each Writing Prompt is expected to cost 0.002
 * USD; a call costs 0.005.
 */
export function createFakeWritingPromptWriter({
  write = (brief) => fakeWritingPrompts(brief),
}: {
  write?: (brief: WritingPromptRequest, attempt: number) => WrittenWritingPrompt[] | Error;
} = {}) {
  const calls: WritingPromptRequest[] = [];
  const writer: WritingPromptWriter & { calls: typeof calls } = {
    calls,
    estimateCost: (_brief, count) => 0.002 * count,
    async writePrompts(brief) {
      calls.push(brief);
      const result = write(brief, calls.length);
      if (result instanceof Error) throw result;
      return { result, costUsd: 0.005 };
    },
  };
  return writer;
}

/**
 * A WordWriter without AI. By default it drafts `term` as a noun and a verb,
 * leaving out the parts of speech in `skip`; `write` changes what it gives
 * on each call, or makes the call fail. `calls` lists what it was asked.
 */
export function createFakeWordWriter({
  write = (request) => fakeWordDrafts(request.term, ["n", "v"].filter((p) => !request.skip.includes(p))),
}: {
  write?: (request: WordDraftRequest, attempt: number) => WordDraft[] | null | Error;
} = {}) {
  const calls: WordDraftRequest[] = [];
  const writer: WordWriter & { calls: typeof calls } = {
    calls,
    async writeDrafts(request) {
      calls.push(request);
      const result = write(request, calls.length);
      if (result instanceof Error) throw result;
      return { result, costUsd: 0.0012 };
    },
  };
  return writer;
}

/** A whole Word Draft of `term` for each of `partsOfSpeech`. */
export function fakeWordDrafts(term: string, partsOfSpeech: string[]): WordDraft[] {
  return partsOfSpeech.map((partOfSpeech) => ({
    term,
    partOfSpeech,
    meaning: `nghĩa ${partOfSpeech} của ${term}`,
    ipaUk: `/${term}-uk/`,
    ipaUs: `/${term}-us/`,
    example: `An example with ${term}.`,
    exampleTranslation: `Một ví dụ với ${term}.`,
    definition: `what ${term} means as ${partOfSpeech}`,
    definitionTranslation: `nghĩa của ${term} khi là ${partOfSpeech}`,
  }));
}

/** The Writing Prompts createFakeWritingPromptWriter writes by default for `brief`. */
export function fakeWritingPrompts(
  brief: Pick<WritingPromptRequest, "count" | "topic" | "hints">,
): WrittenWritingPrompt[] {
  return Array.from({ length: brief.count }, (_, i) => ({
    english: `Prompt ${i + 1} about ${brief.topic}.`,
    vietnamese: `Đề ${i + 1} về ${brief.topic}.`,
    ideas: brief.hints ? [`Ý ${i + 1}a`, `Ý ${i + 1}b`] : [],
    usefulWords: brief.hints ? ["travel", "weekend"] : [],
  }));
}

/** The Dictation Lesson createFakeDictationWriter writes by default for `brief`. */
export function fakeDictationLesson(
  brief: Pick<LessonBrief, "scenario" | "style" | "lines">,
  count = brief.lines.min,
): WrittenDictationLesson {
  const conversation = brief.style === "conversation";
  return {
    title: brief.scenario,
    lines: Array.from({ length: count }, (_, i) => ({
      speaker: conversation ? (i % 2 === 0 ? "Anna" : "Ben") : NARRATOR,
      voice: conversation && i % 2 === 1 ? "male" : "female",
      english: `Line ${i + 1} of ${brief.scenario}.`,
      vietnamese: `Câu ${i + 1} của ${brief.scenario}.`,
      acceptedSpellings: [],
    })),
  };
}

/**
 * Audio without TTS or storage. Speaking a Word's `term` in `accent` gives
 * the bytes of "accent:term", and a Dictation Line's `text` in `voice` the
 * bytes of "accent:voice:text"; storing keeps them at a made-up URL. `fail`
 * makes speaking fail for the text, accent and voice it is true for.
 * `heard(url)` says what the stored audio at `url` says, or null when
 * nothing is there, and `spoken` lists everything asked for, as said.
 */
/** An AvatarStore in memory, with the files it holds by key. */
export function createFakeAvatarStore() {
  const files = new Map<string, { image: Uint8Array; contentType: string }>();
  const prefix = "https://avatars.test/";
  const avatarStore: AvatarStore = {
    async put(key, image, contentType) {
      files.set(key, { image, contentType });
      return prefix + key;
    },
    keyOf: (url) => (url.startsWith(prefix) ? url.slice(prefix.length) : null),
    async remove(key) {
      files.delete(key);
    },
  };
  return { avatarStore, files };
}

/** An MP3 of `frames` silent frames of 24 ms each, as Google TTS codes them: MPEG 2, 24 kHz, 32 kbit/s. */
export function silentMp3(frames: number): Uint8Array<ArrayBuffer> {
  const audio = new Uint8Array(frames * 96);
  for (let i = 0; i < frames; i++) audio.set([0xff, 0xf3, 0x44, 0xc4], i * 96);
  return audio;
}

export function createFakeWordAudio({
  fail = () => false,
}: {
  fail?: (text: string, accent: Accent, voice?: DictationVoice) => boolean;
} = {}) {
  const files = new Map<string, Uint8Array>();
  const spoken: string[] = [];
  const wordAudio: WordAudio = {
    synthesizer: {
      async speak(text, accent, voice) {
        const said = voice ? `${accent}:${voice}:${text}` : `${accent}:${text}`;
        spoken.push(said);
        if (fail(text, accent, voice)) throw new Error(`Cannot say "${text}"`);
        return new TextEncoder().encode(said);
      },
    },
    store: {
      async put(key, audio) {
        const url = `https://audio.test/${key}`;
        files.set(url, audio);
        return url;
      },
      async find(key) {
        const url = `https://audio.test/${key}`;
        return files.has(url) ? url : null;
      },
    },
  };
  const heard = (url: string | null) => {
    const audio = url === null ? undefined : files.get(url);
    return audio ? new TextDecoder().decode(audio) : null;
  };
  return { wordAudio, heard, spoken };
}
