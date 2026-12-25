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
export const MAX_GRAMMAR_HIGHLIGHTS_PER_LINE = 2;
/** The most times one Grammar Point is explained in a Dictation Lesson. */
const MAX_PER_LESSON = 2;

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

/**
 * `highlights` of a line whose English is now `english`: those to keep, as
 * all their phrases are still in it, and those to drop.
 */
export function keepHighlights(english: string, highlights: GrammarHighlight[]) {
  const kept: GrammarHighlight[] = [];
  const dropped: GrammarHighlight[] = [];
  for (const highlight of highlights) {
    (missingPhrases(english, highlight.phrases).length === 0 ? kept : dropped).push(highlight);
  }
  return { kept, dropped };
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

/** What is wrong with one Grammar Highlight of a line. */
type HighlightFault =
  | { kind: "unknown-point"; point: string }
  | { kind: "no-phrases" }
  | { kind: "phrase-not-in-line"; phrase: string }
  | { kind: "blank-explanation" };

/** Everything wrong with `highlight` as one of the line `english`. */
function highlightFaults(english: string, { point, phrases, explanation }: GrammarHighlight): HighlightFault[] {
  const faults: HighlightFault[] = [];
  if (grammarPointName(point) === null) faults.push({ kind: "unknown-point", point });
  if (phrases.length === 0) faults.push({ kind: "no-phrases" });
  for (const phrase of missingPhrases(english, phrases)) faults.push({ kind: "phrase-not-in-line", phrase });
  if (!explanation.trim()) faults.push({ kind: "blank-explanation" });
  return faults;
}

/** Why the Grammar Highlights given a line cannot be saved: which of them, by index, and what is wrong. */
export type GrammarHighlightProblem =
  | { kind: "too-many-in-line"; most: number }
  | ({ index: number } & HighlightFault)
  /** `positions` are the other lines of the lesson that explain the Grammar Point already. */
  | { kind: "too-many-in-lesson"; index: number; point: string; most: number; positions: number[] };

/** Thrown when the Grammar Highlights given a Dictation Line do not fit it or its lesson. */
export class GrammarHighlightError extends Error {
  constructor(public readonly problems: GrammarHighlightProblem[]) {
    super(`The Grammar Highlights cannot be saved: ${problems.map((p) => p.kind).join(", ")}`);
    this.name = "GrammarHighlightError";
  }
}

/**
 * `highlights` for the line `english`, tidied, checked by the rules a
 * content file is. `others` are the other lines of its lesson. Throws
 * GrammarHighlightError listing everything wrong.
 */
export function checkHighlights(
  english: string,
  highlights: GrammarHighlight[],
  others: { position: number; grammarHighlights: GrammarHighlight[] }[],
): GrammarHighlight[] {
  const problems: GrammarHighlightProblem[] = [];
  if (highlights.length > MAX_GRAMMAR_HIGHLIGHTS_PER_LINE) problems.push({ kind: "too-many-in-line", most: MAX_GRAMMAR_HIGHLIGHTS_PER_LINE });
  highlights.forEach((highlight, index) => {
    problems.push(...highlightFaults(english, highlight).map((fault) => ({ index, ...fault })));
    const { point } = highlight;
    const uses = ({ grammarHighlights }: { grammarHighlights: GrammarHighlight[] }) =>
      grammarHighlights.filter((other) => other.point === point).length;
    const before = highlights.slice(0, index).filter((other) => other.point === point).length;
    if (others.reduce((sum, line) => sum + uses(line), before) < MAX_PER_LESSON) return;
    const positions = others.filter((line) => uses(line) > 0).map(({ position }) => position);
    problems.push({ kind: "too-many-in-lesson", index, point, most: MAX_PER_LESSON, positions });
  });
  if (problems.length > 0) throw new GrammarHighlightError(problems);
  return highlights.map(tidyHighlight);
}

/** `highlight` with its phrases and explanation tidied as by tidyLine. */
function tidyHighlight({ point, phrases, explanation }: GrammarHighlight): GrammarHighlight {
  return { point, phrases: phrases.map(tidyLine), explanation: tidyLine(explanation) };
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

  function reportFault(at: string, fault: HighlightFault) {
    switch (fault.kind) {
      case "unknown-point":
        return report(`${at}.point`, `there is no Grammar Point "${fault.point}"`);
      case "no-phrases":
        return report(`${at}.phrases`, "must be a list of at least one phrase of the line");
      case "phrase-not-in-line":
        return report(`${at}.phrases`, `"${fault.phrase}" is not whole words of the line, in order`);
      case "blank-explanation":
        return report(`${at}.explanation`, "must not be blank");
    }
  }

  return {
    /** `value`, at `path` in the file, as Grammar Highlights of the line `english`, tidied. */
    checkLine(path: string, english: string, value: unknown): GrammarHighlight[] {
      if (!Array.isArray(value)) {
        report(path, "must be a list of { point, phrases, explanation }");
        return [];
      }
      if (value.length > MAX_GRAMMAR_HIGHLIGHTS_PER_LINE) report(path, `a line has at most ${MAX_GRAMMAR_HIGHLIGHTS_PER_LINE}`);
      return value.flatMap((highlight: unknown, i) => {
        const at = `${path}[${i}]`;
        if (!isHighlight(highlight)) {
          report(at, "must be { point, phrases, explanation }");
          return [];
        }
        times.set(highlight.point, (times.get(highlight.point) ?? 0) + 1);
        for (const fault of highlightFaults(english, highlight)) reportFault(at, fault);
        return tidyHighlight(highlight);
      });
    },

    /** Checks how often each Grammar Point came up in the lines checked. */
    checkLesson(path: string) {
      for (const [point, count] of times) {
        if (count <= MAX_PER_LESSON) continue;
        report(path, `the Grammar Point "${point}" is explained ${count} times, at most ${MAX_PER_LESSON} in a lesson`);
      }
    },
  };
}
