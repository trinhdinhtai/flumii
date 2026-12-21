"use server";

import { refresh } from "next/cache";
import {
  type Direction,
  type Level,
  SentenceDoneError,
  type TranslationResult,
} from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { isLevel, isUuid } from "@/app/quan-ly/bai-doc/labels";
import { isDirection } from "./labels";

/** Remembers the direction and level the Learner picked. */
export async function savePreferencesAction(direction: Direction, level: Level) {
  const { learner } = await requireLearner();
  if (!isDirection(direction) || !isLevel(level)) {
    throw new Error("Invalid translation preferences");
  }
  await core.setTranslationPreferences(learner.id, { direction, level });
}

export type SubmitTranslationState =
  | { ok: true; result: TranslationResult }
  | { ok: false; error: string };

/** Grades the Learner's translation of one Sentence of a Passage. */
export async function submitTranslationAction(
  passageId: string,
  position: number,
  direction: Direction,
  text: string,
): Promise<SubmitTranslationState> {
  const { learner } = await requireLearner();
  if (
    typeof passageId !== "string" ||
    !isUuid(passageId) ||
    !Number.isInteger(position) ||
    !isDirection(direction) ||
    typeof text !== "string"
  ) {
    return { ok: false, error: "Yêu cầu không hợp lệ." };
  }
  if (!text.trim()) return { ok: false, error: "Bạn chưa nhập bản dịch." };

  try {
    const result = await core.submitTranslation(
      learner.id,
      { passageId, position, direction },
      text,
    );
    return { ok: true, result };
  } catch (error) {
    if (error instanceof SentenceDoneError) {
      return { ok: false, error: "Câu này đã xong. Tải lại trang để làm tiếp." };
    }
    throw error;
  }
}

/** Starts the Passage over from its first Sentence. */
export async function redoPassageAction(passageId: string, direction: Direction) {
  const { learner } = await requireLearner();
  if (typeof passageId !== "string" || !isUuid(passageId) || !isDirection(direction)) {
    throw new Error("Invalid Passage");
  }
  await core.redoPassage(learner.id, passageId, direction);
  refresh();
}
