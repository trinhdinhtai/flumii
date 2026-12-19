"use server";

import {
  GAP_ANSWER_MAX,
  GrammarExerciseAnsweredError,
  isGapAnswerBlank,
  type GrammarAnswer,
  type GrammarAnswerResult,
} from "@/core";
import { isUuid } from "@/app/quan-ly/bai-doc/labels";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export type AnswerGrammarExerciseState = { ok: true; result: GrammarAnswerResult } | { ok: false; error: string };

/**
 * Answers one Grammar Exercise of the Learner's Grammar Run: with the
 * option chosen, as shown, or with what they typed in its gap.
 */
export async function answerGrammarExerciseAction(
  runId: string,
  exerciseId: string,
  answer: unknown,
): Promise<AnswerGrammarExerciseState> {
  const { learner } = await requireLearner();
  if (!isUuid(runId) || !isUuid(exerciseId) || !isAnswer(answer)) throw new Error("Invalid Grammar Exercise answer");
  if (answer.kind === "gap" && isGapAnswerBlank(answer.text)) {
    return { ok: false, error: "Hãy gõ câu trả lời vào chỗ trống." };
  }
  try {
    const result = await core.answerGrammarExercise(learner.id, runId, exerciseId, answer);
    if (!result) return { ok: false, error: "Bài này vừa được ẩn nên không làm tiếp được nữa." };
    return { ok: true, result };
  } catch (error) {
    if (error instanceof GrammarExerciseAnsweredError) {
      return { ok: false, error: "Câu này đã được trả lời rồi. Hãy tải lại trang để làm tiếp." };
    }
    throw error;
  }
}

/** Whether `answer`, sent by the browser, is shaped as a Grammar Exercise answer. */
function isAnswer(answer: unknown): answer is GrammarAnswer {
  if (typeof answer !== "object" || answer === null) return false;
  const { kind, option, text } = answer as Record<string, unknown>;
  if (kind === "choice") return Number.isInteger(option);
  if (kind === "gap") return typeof text === "string" && text.length <= GAP_ANSWER_MAX;
  return false;
}
