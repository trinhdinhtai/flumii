import type { GrammarScore } from "./grammar-run";

/**
 * How much XP (lá) each unit of learning earns: about 5 a minute of focused
 * study. Both awarding XP and converting past learning use these, so the two
 * never disagree. A Rating never changes the XP (ADR 0010).
 */

/** Each Card rated in Daily Review, whatever the Rating. */
export const XP_PER_REVIEWED_CARD = 1;

/** Each Word learned in a Learn Session lesson, remembered or missed. */
export const XP_PER_LESSON_WORD = 4;

/** Each Dictation Line typed in a completed Dictation Run. */
export const XP_PER_DICTATION_LINE = 2;

/** On top, for each of those typed right without seeing the answer. */
export const XP_PER_DICTATION_LINE_TYPED_RIGHT = 1;

/** Each Grammar Exercise answered in a completed Grammar Run. */
export const XP_PER_GRAMMAR_EXERCISE = 2;

/** On top, for each of those answered right. */
export const XP_PER_GRAMMAR_EXERCISE_RIGHT = 1;

/** Each Grammar Exercise answered in Grammar Review, right or wrong. */
export const XP_PER_GRAMMAR_REVIEW_EXERCISE = 1;

/** Each Sentence of a Passage translated to the end. */
export const XP_PER_SENTENCE = 3;

/**
 * The XP for doing again what the Learner has already completed: a
 * Dictation Lesson, a Grammar Lesson, or a Passage in the same direction.
 * Half, rounded down.
 */
export function xpForRedo(xp: number): number {
  return Math.floor(xp / 2);
}

/**
 * The XP for a completed Dictation Run: for each line typed, a song's
 * repeated lines not, and more for each typed right. `redo` when the
 * Learner had completed the lesson before.
 */
export function dictationRunXp({ typed, typedRight }: { typed: number; typedRight: number }, redo: boolean): number {
  const xp = typed * XP_PER_DICTATION_LINE + typedRight * XP_PER_DICTATION_LINE_TYPED_RIGHT;
  return redo ? xpForRedo(xp) : xp;
}

/**
 * The XP for a completed Grammar Run: for each exercise answered, and
 * more for each answered right, whether the run passes or not. `redo` when
 * the Learner had completed a run of the lesson before, and for every Mixed
 * Grammar Run, which is made of what lessons already teach.
 */
export function grammarRunXp({ right, total }: GrammarScore, redo: boolean): number {
  const xp = total * XP_PER_GRAMMAR_EXERCISE + right * XP_PER_GRAMMAR_EXERCISE_RIGHT;
  return redo ? xpForRedo(xp) : xp;
}

/**
 * The XP for a Passage translated to the end, by its Sentences. `redo`
 * when the Learner had finished it in the same direction before.
 */
export function passageRunXp(sentences: number, redo: boolean): number {
  const xp = sentences * XP_PER_SENTENCE;
  return redo ? xpForRedo(xp) : xp;
}
