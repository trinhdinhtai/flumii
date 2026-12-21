/**
 * Writes with Gemini the Definition every Library Word is missing, in
 * English and in Vietnamese (#152). Safe to stop and run again: Words that
 * have a Definition are skipped, and each batch is saved as it comes back.
 *
 *   pnpm definitions:fill files [--limit N] [--batch N]
 *     Fills the Curated Deck files in content/decks/, keeping their format.
 *     A Word listed by several Decks is asked about once and gets the same
 *     Definition in each; one a Deck has already is copied to the others.
 *
 *   pnpm definitions:fill db [--limit N] [--batch N]
 *     Fills the Library Words in DATABASE_URL, since an import never
 *     rewrites a Word the library has: first with the Definitions the deck
 *     files have, then with Gemini for the rest. Personal Words are never
 *     touched.
 *
 *   pnpm definitions:fill submit [--limit N] [--batch N]
 *   pnpm definitions:fill collect
 *     As `files`, at half the price, through Gemini's Batch API: submit
 *     sends every Word missing a Definition in one job, noted in
 *     .definitions-batch.json; collect, run later, writes its answers once
 *     it has ended (usually within minutes, at most a day). Words it could
 *     not fill are sent again by the next submit.
 *
 * --limit asks Gemini about only the first N Words, to check the output
 * first; --limit 0 only copies what the deck files have.
 */
import "dotenv/config";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  askedAbout,
  checkDefinitionAnswers,
  createCore,
  deckFileWord,
  DEFINITION_BATCH_SIZE,
  definitionBatches,
  failedBatch,
  sameWordKey,
  wordFromDeckFile,
  writeDefinitionsInBatches,
  type DeckFileWord,
  type Definition,
  type DefinitionRequest,
  type DefinitionRun,
  type DefinitionWriter,
  type LibraryWordInput,
} from "@flumii/core";
import * as schema from "@flumii/db/schema";
import {
  createGeminiDefinitionBatches,
  createGeminiDefinitionWriter,
} from "@/server/gemini-definition-writer";

/**
 * A Curated Deck file as read, with its Words as LibraryWordInput, to write
 * back in the same format.
 */
type DeckFile = {
  file: string;
  crlf: boolean;
  content: { words: LibraryWordInput[] };
};

const DECKS = path.join(import.meta.dirname, "../../../content", "decks");

function readDecks(): DeckFile[] {
  return readdirSync(DECKS, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => {
      const file = path.join(DECKS, name);
      const text = readFileSync(file, "utf8");
      const content = JSON.parse(text) as { words: DeckFileWord[] };
      return {
        file,
        crlf: text.includes("\r\n"),
        content: { ...content, words: content.words.map(wordFromDeckFile) },
      };
    });
}

/** Writes `deck` as the files are written: two-space JSON, ending in a newline. */
function writeDeck({ file, crlf, content }: DeckFile) {
  const deck = { ...content, words: content.words.map(deckFileWord) };
  const text = `${JSON.stringify(deck, null, 2)}\n`;
  writeFileSync(file, crlf ? text.replaceAll("\n", "\r\n") : text);
}

const hasDefinition = (w: LibraryWordInput) => Boolean(w.definition && w.definitionTranslation);

/**
 * The deck files' Words: those missing a Definition, as requests keyed by
 * sameWordKey, after copying one a Deck has to the Decks that miss it, and
 * how to save Definitions into every listing of their Word.
 */
function deckWords() {
  const decks = readDecks();
  /** Each Word, by sameWordKey, with every place it is listed. */
  const words = new Map<string, { word: LibraryWordInput; deck: DeckFile }[]>();
  for (const deck of decks) {
    for (const word of deck.content.words) {
      const key = sameWordKey(word.term, word.partOfSpeech);
      words.set(key, [...(words.get(key) ?? []), { word, deck }]);
    }
  }

  /** Gives every listing of `key` `definition`, and saves the files it changed. */
  function save(definitions: Map<string, Definition>) {
    const changed = new Set<DeckFile>();
    for (const [key, definition] of definitions) {
      for (const { word, deck } of words.get(key)!) {
        if (hasDefinition(word)) continue;
        Object.assign(word, definition);
        changed.add(deck);
      }
    }
    changed.forEach(writeDeck);
  }

  const copied = new Map<string, Definition>();
  const requests: DefinitionRequest[] = [];
  for (const [key, listings] of words) {
    const known = listings.find(({ word }) => hasDefinition(word))?.word;
    if (known) {
      if (listings.some(({ word }) => !hasDefinition(word))) {
        copied.set(key, {
          definition: known.definition!,
          definitionTranslation: known.definitionTranslation!,
        });
      }
      continue;
    }
    const { word } = listings[0];
    requests.push({ key, ...word });
  }
  save(copied);
  console.log(
    `${words.size} Words in ${decks.length} deck files: ${copied.size} copied from another Deck, ` +
      `${requests.length} to write.`,
  );
  return { requests, save };
}

async function fillFiles(writer: DefinitionWriter, limit: number, batchSize: number) {
  const { requests, save } = deckWords();
  return writeDefinitionsInBatches(writer, requests.slice(0, limit), save, { batchSize });
}

/** Where submit notes the batch job collect is to read. */
const BATCH_JOB = path.join(process.cwd(), ".definitions-batch.json");

type BatchJobNote = { name: string; batches: DefinitionRequest[][] };

async function submitFiles(apiKey: string, limit: number, batchSize: number) {
  if (existsSync(BATCH_JOB)) {
    throw new Error(`A batch job is waiting already: run collect first (${BATCH_JOB})`);
  }
  const { requests } = deckWords();
  const batches = definitionBatches(requests.slice(0, limit), batchSize);
  if (batches.length === 0) return console.log("Nothing to ask about.");
  const name = await createGeminiDefinitionBatches(apiKey).submit(batches.map(askedAbout));
  writeFileSync(BATCH_JOB, JSON.stringify({ name, batches } satisfies BatchJobNote));
  console.log(
    `Sent ${batches.flat().length} Words in ${batches.length} batches as ${name}. ` +
      "Run `pnpm definitions:fill collect` later to write the answers.",
  );
}

async function collectFiles(apiKey: string): Promise<DefinitionRun | null> {
  if (!existsSync(BATCH_JOB)) throw new Error("No batch job waiting: run submit first");
  const { name, batches } = JSON.parse(readFileSync(BATCH_JOB, "utf8")) as BatchJobNote;
  const job = await createGeminiDefinitionBatches(apiKey).collect(name);
  if (!job.done) {
    console.log(`${name} is ${job.state}: run collect again later.`);
    return null;
  }
  const { save } = deckWords();
  const run: DefinitionRun = { filled: 0, problems: [], costUsd: 0 };
  batches.forEach((batch, i) => {
    const result = job.results[i] ?? { error: `${name} ended ${job.state}` };
    if ("error" in result) {
      run.problems.push(...failedBatch(batch, result.error));
      return;
    }
    run.costUsd += result.costUsd;
    const { good, problems } = checkDefinitionAnswers(batch, result.result);
    run.problems.push(...problems);
    save(good);
    run.filled += good.size;
  });
  rmSync(BATCH_JOB);
  return run;
}

async function fillDatabase(writer: DefinitionWriter, limit: number | undefined, batchSize: number) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    const core = createCore({
      db: drizzle({ client, schema }),
      clock: { now: () => new Date() },
      definitionWriter: writer,
    });
    const defined = readDecks()
      .flatMap((deck) => deck.content.words)
      .filter(hasDefinition) as (LibraryWordInput & Definition)[];
    const copied = await core.copyLibraryWordDefinitions(defined);
    console.log(`${copied.filled} Library Words given the Definition of their deck files.`);
    const written = await core.fillLibraryWordDefinitions({ batchSize, limit });
    return {
      filled: copied.filled + written.filled,
      problems: [...copied.problems, ...written.problems],
      costUsd: written.costUsd,
    };
  } finally {
    await client.end();
  }
}

/** Logs what each batch did, so a long run shows its progress. */
function loggingWriter(writer: DefinitionWriter): DefinitionWriter {
  let words = 0;
  let costUsd = 0;
  return {
    async writeDefinitions(requests) {
      const written = await writer.writeDefinitions(requests);
      words += requests.length;
      costUsd += written.costUsd;
      console.log(`  ${words} Words asked about, $${costUsd.toFixed(2)} so far`);
      return written;
    },
  };
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { limit: { type: "string" }, batch: { type: "string" } },
  });
  const [mode] = positionals;
  if (!["files", "db", "submit", "collect"].includes(mode)) {
    throw new Error(
      "Say what to fill: pnpm definitions:fill files|db|submit|collect [--limit N] [--batch N]",
    );
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set (.env.example)");
  const writer = loggingWriter(createGeminiDefinitionWriter(apiKey));
  const batchSize = Number(values.batch ?? DEFINITION_BATCH_SIZE);
  const limit = values.limit === undefined ? undefined : Number(values.limit);

  if (mode === "submit") return submitFiles(apiKey, limit ?? Infinity, batchSize);
  const run =
    mode === "collect"
      ? await collectFiles(apiKey)
      : mode === "files"
        ? await fillFiles(writer, limit ?? Infinity, batchSize)
        : await fillDatabase(writer, limit, batchSize);
  if (!run) return;

  console.log(`Definitions: ${run.filled} written, cost $${run.costUsd.toFixed(2)}`);
  if (run.problems.length > 0) {
    console.log(`Not written, run again to retry (${run.problems.length}):`);
    for (const problem of run.problems) console.log(`  ${problem}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
