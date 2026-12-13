import type { AcceptedSpelling, DictationVoice, WordPronunciation } from "./dictation-lesson";
import type { Level } from "./passage";
import type { Written } from "./passage-writer";

/**
 * What a Dictation Collection's lessons are like, so AI writes the right
 * kind: a conversation between two people, a story with a narrator (one for
 * children too), listening practice in the style of an exam, talks like the
 * news, a TED talk or a video, or drills on sounds, numbers or spelling. A
 * Collection an Operator added later is `other`, and AI goes by its name.
 */
export type DictationStyle =
  | "conversation"
  | "story"
  | "kids-story"
  | "toeic"
  | "ielts"
  | "toefl"
  | "oet"
  | "video"
  | "news"
  | "ted"
  | "ipa"
  | "numbers"
  | "spelling"
  | "other";

/** The speaker of the narration in a story. */
export const NARRATOR = "Người kể";

/** What a Dictation Lesson to be written should be. */
export type DictationBrief = {
  level: Level;
  /** The Dictation Collection's name. */
  collection: string;
  style: DictationStyle;
};

/** A Dictation Line as written by AI. */
export type WrittenDictationLine = {
  speaker: string;
  voice: DictationVoice;
  english: string;
  vietnamese: string;
  acceptedSpellings: AcceptedSpelling[];
  /** How each word of the line is said, in IPA; AI may leave it out. */
  pronunciations?: WordPronunciation[];
};

/** A Dictation Lesson as written by AI. */
export type WrittenDictationLesson = { title: string; lines: WrittenDictationLine[] };

/**
 * Writes Dictation Lessons with AI. The core decides how many, checks what
 * comes back and retries; the writer only talks to the AI.
 */
export type DictationWriter = {
  /** The expected cost in USD of writing `count` Dictation Lessons, without AI. */
  estimateCost(brief: DictationBrief, count: number): number;

  /**
   * `count` different situations a Dictation Lesson could be about, none
   * like the titles in `avoid`.
   */
  planScenarios(
    brief: DictationBrief & { count: number; avoid: string[] },
  ): Promise<Written<string[]>>;

  /**
   * A Dictation Lesson about `scenario` with `lines.min` to `max` lines,
   * each `words.min` to `max` words long.
   */
  writeLesson(
    brief: DictationBrief & {
      scenario: string;
      lines: { min: number; max: number };
      words: { min: number; max: number };
    },
  ): Promise<Written<WrittenDictationLesson>>;
};
