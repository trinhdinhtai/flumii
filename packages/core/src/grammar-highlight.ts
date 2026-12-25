import type * as schema from "@flumii/db/schema";
import { tidyLine } from "./content-text";
import { dictationWords, findPhrase } from "./dictation-text";
import { grammarPointName } from "./grammar-point";

/** The published Grammar Lesson to learn a Grammar Point from. */
export type LessonTeaching = {
  slug: string;
  /** Whether it has Grammar Exercises, to do in a Grammar Run. */
  hasExercises: boolean;
};

/**
 * A Grammar Point worth learning in a Dictation Line, by its code, with the
 * phrases of the line that use it, in order, and why the line does, in
 * Vietnamese.
 */
export type GrammarHighlight = schema.GrammarHighlightRow;

/** A Grammar Highlight as a Learner reads it. */
export type GrammarHighlightToStudy = {
  /** The Vietnamese name of its Grammar Point. */
  name: string;
  phrases: string[];
  explanation: string;
  /** Where to learn its Grammar Point; null when no published Grammar Lesson teaches it. */
  lesson: LessonTeaching | null;
};

/** The most Grammar Highlights a Dictation Line has. */
const MOST_PER_LINE = 2;
/** The most times one Grammar Point is explained in a Dictation Lesson. */
const MOST_PER_LESSON = 2;

/** Those of `phrases` that do not stand in `english` as whole words, each after the one before. */
function missingPhrases(english: string, phrases: string[]): string[] {
  const missing: string[] = [];
  let end = 0;
  for (const phrase of phrases) {
    const from = findPhrase(english, phrase, end);
    if (from < 0) {
      missing.push(phrase);
      continue;
    }
    end = from + dictationWords(phrase).length;
  }
  return missing;
}

/** Those of `highlights` whose phrases are all still in `english`, now the English of their line. */
export function highlightsStillIn(english: string, highlights: GrammarHighlight[]): GrammarHighlight[] {
  return highlights.filter(({ phrases }) => missingPhrases(english, phrases).length === 0);
}

/** `highlights` of a line for a Learner to read, with the Grammar Lesson for each Grammar Point. */
export function highlightsToStudy(
  highlights: GrammarHighlight[],
  lessons: Map<string, LessonTeaching>,
): GrammarHighlightToStudy[] {
  return highlights.flatMap(({ point, phrases, explanation }) => {
    const name = grammarPointName(point);
    // Checked when it was saved; one the catalogue has lost since is not worth losing the lesson for.
    return name === null ? [] : [{ name, phrases, explanation, lesson: lessons.get(point) ?? null }];
  });
}

/** Tells what is wrong with a content file: where in it, then what. */
type Report = (path: string, message: string) => void;

function isHighlight(value: unknown): value is GrammarHighlight {
  if (typeof value !== "object" || value === null) return false;
  const { point, phrases, explanation } = value as Record<string, unknown>;
  return (
    typeof point === "string" &&
    typeof explanation === "string" &&
    Array.isArray(phrases) &&
    phrases.every((phrase) => typeof phrase === "string")
  );
}

/**
 * The Grammar Highlights a content file gives the lines of one Dictation
 * Lesson, checked line by line, then `checkLesson` for the lesson whole.
 */
export function grammarHighlightCheck(report: Report) {
  const times = new Map<string, number>();
  return {
    /** `value`, at `path` in the file, as Grammar Highlights of the line `english`, tidied. */
    checkLine(path: string, english: string, value: unknown): GrammarHighlight[] {
      if (!Array.isArray(value)) {
        report(path, "must be a list of { point, phrases, explanation }");
        return [];
      }
      if (value.length > MOST_PER_LINE) report(path, `a line has at most ${MOST_PER_LINE}`);
      return value.flatMap((highlight: unknown, i) => {
        const at = `${path}[${i}]`;
        if (!isHighlight(highlight)) {
          report(at, "must be { point, phrases, explanation }");
          return [];
        }
        const { point, phrases, explanation } = highlight;
        times.set(point, (times.get(point) ?? 0) + 1);
        if (grammarPointName(point) === null) report(`${at}.point`, `there is no Grammar Point "${point}"`);
        if (phrases.length === 0) report(`${at}.phrases`, "must be a list of at least one phrase of the line");
        for (const phrase of missingPhrases(english, phrases)) {
          report(`${at}.phrases`, `"${phrase}" is not whole words of the line, in order`);
        }
        if (!explanation.trim()) report(`${at}.explanation`, "must not be blank");
        return { point, phrases: phrases.map(tidyLine), explanation: tidyLine(explanation) };
      });
    },

    /** Checks how often each Grammar Point came up in the lines checked. */
    checkLesson(path: string) {
      for (const [point, count] of times) {
        if (count <= MOST_PER_LESSON) continue;
        report(path, `the Grammar Point "${point}" is explained ${count} times, at most ${MOST_PER_LESSON} in a lesson`);
      }
    },
  };
}
