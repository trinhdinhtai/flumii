"use server";

import { MAX_WRITING_LENGTH, WritingPromptNotFoundError, WritingTooLongError } from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { isUuid } from "@/app/quan-ly/bai-doc/labels";

/** Keeps what the Learner wrote as their Writing in progress. Returns why when it is not kept. */
export async function saveWritingDraftAction(
  promptId: string,
  text: string,
): Promise<{ error: string | null }> {
  const { learner } = await requireLearner();
  if (typeof promptId !== "string" || !isUuid(promptId) || typeof text !== "string") {
    return { error: "Yêu cầu không hợp lệ." };
  }
  try {
    await core.saveWritingDraft(learner.id, promptId, text);
    return { error: null };
  } catch (error) {
    if (error instanceof WritingPromptNotFoundError) {
      return { error: "Đề này không còn để viết nữa nên bài chưa được lưu." };
    }
    if (error instanceof WritingTooLongError) {
      return { error: `Bài viết dài quá ${MAX_WRITING_LENGTH.toLocaleString("vi-VN")} ký tự nên chưa được lưu.` };
    }
    throw error;
  }
}
