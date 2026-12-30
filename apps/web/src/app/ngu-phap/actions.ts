"use server";

import {
  TYPED_ANSWER_MAX,
  GrammarExerciseAnsweredError,
  GrammarReviewStaleError,
  GrammarRunCancelledError,
  isTypedAnswerBlank,
  type GrammarAnswer,
  type GrammarAnswerResult,
  type GrammarReviewResult,
  type GrammarReviewToDo,
  type MixedGrammarAnswerResult,
  type PlacementTestAnswerResult,
} from "@flumii/core";
import { isUuid } from "@/app/quan-ly/bai-doc/labels";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export type AnswerGrammarExerciseState = { ok: true; result: GrammarAnswerResult } | { ok: false; error: string };

/**
 * Answers one Grammar Exercise of the Learner's Grammar Run: with the
 * option chosen, as shown; with what they typed, for a cloze one in each
 * gap of its text; with its pieces in the order they put them, as shown;
 * with whether its sentence is correct, and their correction when not; or
 * with the right half they matched with each left one, as shown.
 */
export async function answerGrammarExerciseAction(
  runId: string,
  exerciseId: string,
  answer: unknown,
): Promise<AnswerGrammarExerciseState> {
  const { learner } = await requireLearner();
  if (!isUuid(runId) || !isUuid(exerciseId) || !isAnswer(answer)) throw new Error("Invalid Grammar Exercise answer");
  const blank = blankError(answer);
  if (blank) return { ok: false, error: blank };
  try {
    const result = await core.answerGrammarExercise(learner.id, runId, exerciseId, answer);
    if (!result) return { ok: false, error: "Bài này vừa được ẩn nên không làm tiếp được nữa." };
    return { ok: true, result };
  } catch (error) {
    if (error instanceof GrammarExerciseAnsweredError) {
      return { ok: false, error: ALREADY_ANSWERED };
    }
    if (error instanceof GrammarRunCancelledError) {
      return {
        ok: false,
        error: "Bài vừa được sửa câu bài tập nên lần làm này đã bị huỷ. Hãy tải lại trang để làm lại từ đầu.",
      };
    }
    throw error;
  }
}

type AnswerState<Result> = { ok: true; result: Result } | { ok: false; error: string };

/** Answers one Grammar Exercise of the Learner's Mixed Grammar Run, the way answerGrammarExerciseAction does one of a lesson's run. */
export async function answerMixedGrammarExerciseAction(
  runId: string,
  exerciseId: string,
  answer: unknown,
): Promise<AnswerState<MixedGrammarAnswerResult>> {
  return answerAcrossLessons(runId, exerciseId, answer, core.answerMixedGrammarExercise);
}

/** Answers one Grammar Exercise of the Learner's Placement Test, the way answerGrammarExerciseAction does one of a lesson's run. */
export async function answerPlacementTestAction(
  runId: string,
  exerciseId: string,
  answer: unknown,
): Promise<AnswerState<PlacementTestAnswerResult>> {
  return answerAcrossLessons(runId, exerciseId, answer, core.answerPlacementTest);
}

/** Answers one Grammar Exercise of a run that is of no one lesson, saving it with `save`. */
async function answerAcrossLessons<Result>(
  runId: string,
  exerciseId: string,
  answer: unknown,
  save: (learnerId: string, runId: string, exerciseId: string, answer: GrammarAnswer) => Promise<Result>,
): Promise<AnswerState<Result>> {
  const { learner } = await requireLearner();
  if (!isUuid(runId) || !isUuid(exerciseId) || !isAnswer(answer)) throw new Error("Invalid Grammar Exercise answer");
  const blank = blankError(answer);
  if (blank) return { ok: false, error: blank };
  try {
    return { ok: true, result: await save(learner.id, runId, exerciseId, answer) };
  } catch (error) {
    if (error instanceof GrammarExerciseAnsweredError) return { ok: false, error: ALREADY_ANSWERED };
    if (error instanceof GrammarRunCancelledError) {
      return {
        ok: false,
        error: "Một câu trong lượt này vừa được sửa nên lượt đã bị huỷ. Hãy tải lại trang để làm lượt mới.",
      };
    }
    throw error;
  }
}

export type AnswerGrammarReviewState = { ok: true; result: GrammarReviewResult } | { ok: false; error: string };

/**
 * Answers one Grammar Exercise of the Learner's Grammar Review, as shown in
 * `showingId`, the way answerGrammarExerciseAction does one of a run.
 */
export async function answerGrammarReviewAction(
  exerciseId: string,
  showingId: string,
  answer: unknown,
): Promise<AnswerGrammarReviewState> {
  const { learner } = await requireLearner();
  if (!isUuid(exerciseId) || !isUuid(showingId) || !isAnswer(answer)) throw new Error("Invalid Grammar Exercise answer");
  const blank = blankError(answer);
  if (blank) return { ok: false, error: blank };
  try {
    const result = await core.answerGrammarReview(learner.id, exerciseId, showingId, answer);
    if (!result) return { ok: false, error: "Bài có câu này vừa được ẩn. Hãy tải lại trang để ôn tiếp các câu khác." };
    return { ok: true, result };
  } catch (error) {
    if (error instanceof GrammarReviewStaleError) {
      return { ok: false, error: "Câu này đã được trả lời ở nơi khác hoặc vừa được sửa. Hãy tải lại trang để ôn tiếp." };
    }
    throw error;
  }
}

/** The exercises due in the Learner's Grammar Review now, to go on once those asked before are answered. */
export async function startGrammarReviewAction(): Promise<GrammarReviewToDo> {
  const { learner } = await requireLearner();
  return core.startGrammarReview(learner.id);
}

/** What to tell a Learner who answers an exercise of a run again, as from another tab. */
const ALREADY_ANSWERED = "Câu này đã được trả lời rồi. Hãy tải lại trang để làm tiếp.";

/** What to tell a Learner whose answer has nothing typed where something is needed; null when it has. */
function blankError(answer: GrammarAnswer): string | null {
  if ("text" in answer && isTypedAnswerBlank(answer.text)) return "Hãy gõ câu trả lời.";
  if (answer.kind === "cloze" && answer.texts.some(isTypedAnswerBlank)) return "Hãy điền hết các chỗ trống.";
  return null;
}

/** More pieces than any word order exercise has: a sentence of a few dozen words at most. */
const ORDER_PIECES_MAX = 100;

/** More pairs than any matching exercise has. */
const MATCHING_PAIRS_MAX = 50;

/** More gaps than any short text has. */
const CLOZE_GAPS_MAX = 50;

/** Whether `answer`, sent by the browser, is shaped as a Grammar Exercise answer. */
function isAnswer(answer: unknown): answer is GrammarAnswer {
  if (typeof answer !== "object" || answer === null) return false;
  const { kind, option, text, texts, pieces, judged, matches } = answer as Record<string, unknown>;
  if (kind === "choice") return Number.isInteger(option);
  if (kind === "order") return isIndexList(pieces, ORDER_PIECES_MAX);
  if (kind === "matching") return isIndexList(matches, MATCHING_PAIRS_MAX);
  if (kind === "gap" || kind === "correction" || kind === "rewrite") return isTypedText(text);
  if (kind === "cloze") return Array.isArray(texts) && texts.length <= CLOZE_GAPS_MAX && texts.every(isTypedText);
  if (kind === "judge") return judged === true || (judged === false && isTypedText(text));
  return false;
}

/** Whether `list` is at most `max` whole numbers, as places of pieces or halves are sent. */
function isIndexList(list: unknown, max: number): list is number[] {
  return Array.isArray(list) && list.length <= max && list.every((i) => Number.isInteger(i));
}

/** Whether `text` may have been typed as an answer, or in a gap. */
function isTypedText(text: unknown): text is string {
  return typeof text === "string" && text.length <= TYPED_ANSWER_MAX;
}
