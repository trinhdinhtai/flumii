import type { Written } from "./passage-writer";

/**
 * A Word Draft: every part of a Word, for one part of speech and its most
 * common sense, as AI wrote it for a Learner. Not saved anywhere until the
 * Learner saves it as a Personal Word.
 */
export type WordDraft = {
  term: string;
  partOfSpeech: string;
  meaning: string;
  ipaUk: string;
  ipaUs: string;
  example: string;
  exampleTranslation: string;
  definition: string;
  definitionTranslation: string;
};

/** What AI is asked for: Word Drafts of `term`, none for the parts of speech in `skip`. */
export type WordDraftRequest = {
  term: string;
  /** Parts of speech the library or the Learner has already, for this term. */
  skip: string[];
  /** The most drafts to write, one per part of speech. */
  max: number;
};

/**
 * Writes Word Drafts with AI. The core checks what comes back and retries;
 * the writer only talks to the AI.
 */
export type WordWriter = {
  /**
   * The Word Drafts `request` asks for, unchecked, and what they cost: none
   * when the AI says there is nothing to write, as for a term that is not
   * English, and null when its answer cannot be read.
   */
  writeDrafts(request: WordDraftRequest): Promise<Written<WordDraft[] | null>>;
};
