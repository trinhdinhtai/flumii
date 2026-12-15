"use server";

import { refresh } from "next/cache";
import { LearnerNameError, MAX_LEARNER_NAME } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export type RenameState = { error: string | null };

/** Gives the signed-in Learner the name in the form, then refreshes the page. */
export async function renameSelfAction(
  _previous: RenameState,
  formData: FormData,
): Promise<RenameState> {
  const { learner } = await requireLearner();
  const name = formData.get("name");
  try {
    await core.renameLearner(learner.id, typeof name === "string" ? name : "");
  } catch (error) {
    if (error instanceof LearnerNameError) {
      return { error: `Tên không được để trống và dài tối đa ${MAX_LEARNER_NAME} ký tự.` };
    }
    throw error;
  }
  refresh();
  return { error: null };
}
