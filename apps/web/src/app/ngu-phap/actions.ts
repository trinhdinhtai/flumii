"use server";

import {
  TYPED_ANSWER_MAX,
  GrammarExerciseAnsweredError,
  GrammarRunCancelledError,
  isTypedAnswerBlank,
  type GrammarAnswer,
  type GrammarAnswerResult,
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
  if ("text" in answer && isTypedAnswerBlank(answer.text)) {
    return { ok: false, error: "Hãy gõ câu trả lời." };
  }
  if (answer.kind === "cloze" && answer.texts.some(isTypedAnswerBlank)) {
    return { ok: false, error: "Hãy điền hết các chỗ trống." };
  }
  try {
    const result = await core.answerGrammarExercise(learner.id, runId, exerciseId, answer);
    if (!result) return { ok: false, error: "Bài này vừa được ẩn nên không làm tiếp được nữa." };
    return { ok: true, result };
  } catch (error) {
    if (error instanceof GrammarExerciseAnsweredError) {
      return { ok: false, error: "Câu này đã được trả lời rồi. Hãy tải lại trang để làm tiếp." };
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
