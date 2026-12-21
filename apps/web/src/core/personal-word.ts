import { and, eq, ne, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { tidyLine } from "./content-text";
import type { LibraryWord } from "./curated-deck";
import { DEFINITION_MAX_LENGTH, normalizeTerm, PARTS_OF_SPEECH } from "./curated-deck-file";
import { libraryWordFields, sameLibraryWord } from "./library-word";
import { audioKeptFor } from "./word-audio";
import { ownList, UUID, WordListNotFoundError } from "./word-list";

/**
 * A Personal Word as a Learner writes it: the term, part of speech and
 * meaning are needed; IPA, the example and the Definition may be left out.
 */
export type PersonalWordInput = {
  term: string;
  partOfSpeech: string;
  meaning: string;
  ipaUk?: string;
  ipaUs?: string;
  example?: string;
  exampleTranslation?: string;
  definition?: string;
  definitionTranslation?: string;
};

/**
 * Thrown when a Personal Word has a blank term or meaning, a part of
 * speech that is not one of PARTS_OF_SPEECH, or a Definition longer than
 * DEFINITION_MAX_LENGTH.
 */
export class PersonalWordInputError extends Error {
  constructor(
    readonly fields: ("term" | "partOfSpeech" | "meaning" | "definition" | "definitionTranslation")[],
  ) {
    super(`A Personal Word needs a valid ${fields.join(", ")}`);
    this.name = "PersonalWordInputError";
  }
}

/**
 * Thrown when a Personal Word would have the term and part of speech of
 * `word`: a Library Word, or another of the Learner's own (`mine`). The
 * Learner can save `word` instead.
 */
export class WordExistsError extends Error {
  constructor(
    readonly word: LibraryWord,
    readonly mine: boolean,
  ) {
    super(`"${word.term}" (${word.partOfSpeech}) exists already`);
    this.name = "WordExistsError";
  }
}

/** Thrown when a Learner acts on a Personal Word that is not theirs or does not exist. */
export class PersonalWordNotFoundError extends Error {
  constructor() {
    super("The Learner has no such Personal Word");
    this.name = "PersonalWordNotFoundError";
  }
}

const OPTIONAL_FIELDS = [
  "ipaUk",
  "ipaUs",
  "example",
  "exampleTranslation",
  "definition",
  "definitionTranslation",
] as const;

/** `input` tidied as by tidyLine. Throws PersonalWordInputError for what is missing or wrong. */
function tidyPersonalWord(input: PersonalWordInput) {
  const word = {
    term: normalizeTerm(tidyLine(input.term)),
    partOfSpeech: tidyLine(input.partOfSpeech),
    meaning: tidyLine(input.meaning),
    ...Object.fromEntries(OPTIONAL_FIELDS.map((field) => [field, tidyLine(input[field] ?? "")])),
  } as Required<PersonalWordInput>;
  const bad: PersonalWordInputError["fields"] = [];
  if (!word.term) bad.push("term");
  if (!PARTS_OF_SPEECH.includes(word.partOfSpeech)) bad.push("partOfSpeech");
  if (!word.meaning) bad.push("meaning");
  for (const field of ["definition", "definitionTranslation"] as const) {
    if (word[field].length > DEFINITION_MAX_LENGTH) bad.push(field);
  }
  if (bad.length > 0) throw new PersonalWordInputError(bad);
  return word;
}

/**
 * The Word the Learner would duplicate by writing `term` and `partOfSpeech`:
 * a Library Word, else one of their own Personal Words other than
 * `exceptId`. Null when there is none.
 */
async function clashingWord(
  q: Db,
  learnerId: string,
  term: string,
  partOfSpeech: string,
  exceptId?: string,
): Promise<WordExistsError | null> {
  const library = await sameLibraryWord(q, term, partOfSpeech);
  if (library) return new WordExistsError(library, false);
  const [mine] = await q
    .select(libraryWordFields)
    .from(schema.word)
    .where(
      and(
        eq(schema.word.learnerId, learnerId),
        eq(sql`lower(${schema.word.term})`, term.toLowerCase()),
        eq(schema.word.partOfSpeech, partOfSpeech),
        exceptId === undefined ? undefined : ne(schema.word.id, exceptId),
      ),
    );
  return mine ? new WordExistsError(mine, true) : null;
}

/** The id of the Learner's Personal Word `wordId`. Throws PersonalWordNotFoundError otherwise. */
async function ownPersonalWord(q: Db, learnerId: string, wordId: string) {
  const [word] = UUID.test(wordId)
    ? await q
        .select({ id: schema.word.id })
        .from(schema.word)
        .where(and(eq(schema.word.id, wordId), eq(schema.word.learnerId, learnerId)))
    : [];
  if (!word) throw new PersonalWordNotFoundError();
  return word.id;
}

export function personalWords({ db, clock }: CoreDeps) {
  return {
    /**
     * Writes a Personal Word, tidied, into the Learner's list `listId` and
     * returns its id. Throws WordExistsError, with the Word to save instead,
     * when the library or the Learner has the same term and part of speech.
     */
    addPersonalWord: (learnerId: string, listId: string, input: PersonalWordInput) =>
      db.transaction(async (tx) => {
        const word = tidyPersonalWord(input);
        const list = await ownList(tx, learnerId, listId);
        if (!list) throw new WordListNotFoundError();
        const clash = () => clashingWord(tx, learnerId, word.term, word.partOfSpeech);
        const found = await clash();
        if (found) throw found;
        const now = clock.now();
        // Skipped when the same Word was written just now too.
        const [created] = await tx
          .insert(schema.word)
          .values({ ...word, learnerId, createdAt: now, updatedAt: now })
          .onConflictDoNothing()
          .returning({ id: schema.word.id });
        if (!created) throw (await clash())!;
        await tx
          .insert(schema.wordListWord)
          .values({ listId: list.id, wordId: created.id, savedAt: now });
        return created.id;
      }),

    /**
     * Changes the Learner's Personal Word `wordId`, tidied; its Card stays.
     * A new term, beyond its case, loses its audio until generateWordAudio
     * makes it again.
     * Throws WordExistsError when the library or the Learner has the new
     * term and part of speech already.
     */
    editPersonalWord: (learnerId: string, wordId: string, input: PersonalWordInput) =>
      db.transaction(async (tx) => {
        const word = tidyPersonalWord(input);
        const id = await ownPersonalWord(tx, learnerId, wordId);
        const found = await clashingWord(tx, learnerId, word.term, word.partOfSpeech, id);
        if (found) throw found;
        await tx
          .update(schema.word)
          .set({ ...word, ...audioKeptFor(word.term), updatedAt: clock.now() })
          .where(eq(schema.word.id, id));
      }),

    /**
     * Deletes the Learner's Personal Word `wordId`: from every list of
     * theirs, with its Card and that Card's history.
     */
    async deletePersonalWord(learnerId: string, wordId: string): Promise<void> {
      const id = await ownPersonalWord(db, learnerId, wordId);
      await db.delete(schema.word).where(eq(schema.word.id, id));
    },
  };
}
