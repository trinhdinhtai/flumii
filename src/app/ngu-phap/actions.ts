"use server";

import { GrammarExerciseAnsweredError, type GrammarAnswerResult } from "@/core";
import { isUuid } from "@/app/quan-ly/bai-doc/labels";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export type AnswerGrammarExerciseState = { ok: true; result: GrammarAnswerResult } | { ok: false; error: string };

/** Answers one Grammar Exercise of the Learner's Grammar Run with the option at `option`, as shown. */
export async function answerGrammarExerciseAction(
  runId: string,
  exerciseId: string,
  option: number,
): Promise<AnswerGrammarExerciseState> {
  const { learner } = await requireLearner();
  if (!isUuid(runId) || !isUuid(exerciseId) || !Number.isInteger(option)) {
    throw new Error("Invalid Grammar Exercise answer");
  }
  try {
    const result = await core.answerGrammarExercise(learner.id, runId, exerciseId, { kind: "choice", option });
    if (!result) return { ok: false, error: "Bài này vừa được ẩn nên không làm tiếp được nữa." };
    return { ok: true, result };
  } catch (error) {
    if (error instanceof GrammarExerciseAnsweredError) {
      return { ok: false, error: "Câu này đã được trả lời rồi. Hãy tải lại trang để làm tiếp." };
    }
    throw error;
  }
}
