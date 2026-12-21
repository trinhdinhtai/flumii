import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { dictationWords, findPhrase, writtenWords } from "@flumii/core/dictation-text";
import { DICTATION_DESCRIPTION_MAX_LENGTH } from "@flumii/core/dictation-lesson";
import { audioFileName, type SourceLesson } from "./source";
import { acceptedSpellingsFrom, type AcceptedSpelling } from "./spellings";
import { likelyVoice } from "./voice";
import { audioKey, type LessonRef } from "./work";

type Ipa = { uk: string; us: string };

/** A word's pronunciations, by the word as Dictation compares it. */
export type KnownPronunciations = Map<string, Ipa>;

/**
 * What a person fills in to make a fetched lesson a Dictation Lesson: the
 * Vietnamese title, description and lines, who says each line, and the
 * IPA of the words no Dictation Lesson has yet.
 */
export type Draft = {
  title: string;
  description: string;
  level: string;
  lines: DraftLine[];
  /** The words no Dictation Lesson file gives a pronunciation, as the line writes them. */
  pronunciations: Record<string, Ipa>;
};

export type DraftLine = {
  position: number;
  english: string;
  /** The line's median pitch in Hz, to tell the speakers apart; null when not measured. */
  pitch: number | null;
  speaker: string;
  voice: string;
  vietnamese: string;
  acceptedSpellings: AcceptedSpelling[];
};

/** A Dictation Lesson file, as content/dictation/ holds them. */
export type LessonFile = {
  collection: string;
  title: string;
  description?: string;
  level: string;
  lines: {
    speaker: string;
    voice: string;
    english: string;
    vietnamese: string;
    audio: string;
    acceptedSpellings?: AcceptedSpelling[];
    pronunciations: { word: string; uk: string; us: string }[];
  }[];
};

/** How Dictation compares `word`, the key of its pronunciation. */
function wordKey(word: string): string {
  return dictationWords(word).join(" ");
}

/** A number, which needs no pronunciation. */
function isNumber(key: string): boolean {
  return /^\p{N}+$/u.test(key);
}

/** The pronunciations of every Dictation Lesson file under `dir` but `except`, relative to it; the first a word has wins. */
export async function knownPronunciations(dir: string, except?: string): Promise<KnownPronunciations> {
  const known: KnownPronunciations = new Map();
  const skipped = except && path.normalize(except);
  const names = (await readdir(dir, { recursive: true }))
    .filter((name) => name.endsWith(".json") && path.normalize(name) !== skipped)
    .sort();
  for (const name of names) {
    const file = JSON.parse(await readFile(path.join(dir, name), "utf8")) as Partial<LessonFile>;
    for (const line of file.lines ?? []) {
      for (const { word, uk, us } of line.pronunciations ?? []) {
        const key = wordKey(word);
        if (key && !known.has(key)) known.set(key, { uk, us });
      }
    }
  }
  return known;
}

/** The draft of a fetched lesson: its English lines and Accepted Spellings, with each line's voice guessed from its pitch. */
export function makeDraft(source: SourceLesson, known: KnownPronunciations, pitches: Map<number, number | null>): Draft {
  const pronunciations: Record<string, Ipa> = {};
  const listed = new Set<string>();
  const lines = source.challenges.map(({ position, content, solution }) => {
    const english = content.trim();
    for (const [key, written] of writtenWords(english)) {
      if (isNumber(key) || known.has(key) || listed.has(key)) continue;
      listed.add(key);
      pronunciations[written] = { uk: "", us: "" };
    }
    const pitch = pitches.get(position) ?? null;
    return {
      position,
      english,
      pitch: pitch === null ? null : Math.round(pitch),
      speaker: "",
      voice: likelyVoice(pitch) ?? "",
      vietnamese: "",
      acceptedSpellings: acceptedSpellingsFrom(solution),
    };
  });
  return { title: "", description: "", level: source.levelName, lines, pronunciations };
}

/**
 * The Dictation Lesson file a filled-in draft makes, or what is still
 * missing or wrong in it, each problem naming where it is.
 */
export function buildLesson(
  draft: Draft,
  known: KnownPronunciations,
  ref: LessonRef,
): { lesson: LessonFile; problems: [] } | { lesson: null; problems: string[] } {
  const problems: string[] = [];
  const ipa = new Map(known);
  for (const [word, { uk, us }] of Object.entries(draft.pronunciations)) {
    if (uk.trim() && us.trim()) ipa.set(wordKey(word), { uk: uk.trim(), us: us.trim() });
  }
  const title = draft.title.trim();
  const description = draft.description.trim();
  if (!title) problems.push("title: blank");
  if (description.length > DICTATION_DESCRIPTION_MAX_LENGTH) {
    problems.push(`description: longer than ${DICTATION_DESCRIPTION_MAX_LENGTH} characters`);
  }
  if (draft.lines.length === 0) problems.push("lines: none");

  const lines: LessonFile["lines"] = draft.lines.map((line) => {
    const at = `line ${line.position}`;
    const english = line.english.trim();
    if (!line.speaker.trim()) problems.push(`${at}: no speaker`);
    if (line.voice !== "male" && line.voice !== "female") problems.push(`${at}: voice must be "male" or "female"`);
    if (!line.vietnamese.trim()) problems.push(`${at}: no Vietnamese`);
    for (const { phrase, spelling } of line.acceptedSpellings) {
      if (findPhrase(english, phrase) < 0) problems.push(`${at}: the accepted spelling's phrase "${phrase}" is not in the line`);
      if (!spelling.trim()) problems.push(`${at}: a blank accepted spelling for "${phrase}"`);
    }
    const pronunciations: LessonFile["lines"][number]["pronunciations"] = [];
    for (const [key, word] of writtenWords(english)) {
      if (isNumber(key)) continue;
      const found = ipa.get(key);
      if (found) pronunciations.push({ word, ...found });
      else problems.push(`${at}: no IPA for "${word}"`);
    }
    return {
      speaker: line.speaker.trim(),
      voice: line.voice,
      english,
      vietnamese: line.vietnamese.trim(),
      audio: audioKey(ref, audioFileName(line.position)),
      ...(line.acceptedSpellings.length > 0 && { acceptedSpellings: line.acceptedSpellings }),
      pronunciations,
    };
  });

  if (problems.length > 0) return { lesson: null, problems };
  return {
    lesson: { collection: ref.collection, title, ...(description && { description }), level: draft.level, lines },
    problems: [],
  };
}
