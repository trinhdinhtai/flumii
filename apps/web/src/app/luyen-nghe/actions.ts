"use server";

import {
  DictationLineNotRightError,
  LINE_NOTE_MAX_LENGTH,
  LineNoteTooLongError,
  type DictationAnswer,
  type DictationLineRef,
  type DictationProgress,
  type DictationRunLine,
} from "@flumii/core";
import { isUuid } from "@/app/quan-ly/bai-doc/labels";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export type SaveDictationLineState =
  | { ok: true; progress: DictationProgress; xp: number }
  | { ok: false; error: string };

/**
 * Saves how one Dictation Line went; gives the lá completing the run with it
 * earned. It leaves the page as it is: the
 * browser keeps the Learner's place and what they typed.
 */
export async function saveDictationLineAction(
  line: DictationRunLine,
  answer: DictationAnswer,
): Promise<SaveDictationLineState> {
  const { learner } = await requireLearner();
  if (
    typeof line?.lessonId !== "string" ||
    !isUuid(line.lessonId) ||
    !Number.isInteger(line.run) ||
    !Number.isInteger(line.position) ||
    !(answer?.outcome === "answer-seen" || (answer?.outcome === "typed-right" && typeof answer.typed === "string"))
  ) {
    throw new Error("Invalid Dictation Line");
  }
  try {
    const saved = await core.saveDictationLine(learner.id, line, answer);
    if (!saved) return { ok: false, error: "Bài này hiện không còn được đăng nên chưa lưu được." };
    const { xp, ...progress } = saved;
    return { ok: true, progress, xp };
  } catch (error) {
    if (error instanceof DictationLineNotRightError) {
      return { ok: false, error: "Câu này vừa được sửa. Hãy tải lại trang để làm tiếp." };
    }
    throw error;
  }
}

export type SaveLineNoteState = { ok: true } | { ok: false; error: string };

/** Keeps the Learner's note on a Dictation Line; a blank one removes it. */
export async function saveLineNoteAction(line: DictationLineRef, text: string): Promise<SaveLineNoteState> {
  const { learner } = await requireLearner();
  if (
    typeof line?.lessonId !== "string" ||
    !isUuid(line.lessonId) ||
    !Number.isInteger(line.position) ||
    typeof text !== "string"
  ) {
    throw new Error("Invalid Line Note");
  }
  try {
    const saved = await core.saveDictationLineNote(learner.id, line, text);
    return saved ? { ok: true } : { ok: false, error: "Bài này hiện không còn được đăng nên chưa lưu được ghi chú." };
  } catch (error) {
    if (error instanceof LineNoteTooLongError) {
      return { ok: false, error: `Ghi chú dài tối đa ${LINE_NOTE_MAX_LENGTH} ký tự.` };
    }
    throw error;
  }
}
