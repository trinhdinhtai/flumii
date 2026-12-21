"use server";

import { NewWordLimitError, type LessonResult } from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

// These actions leave the page as it is: the Learn Session keeps its place
// in the browser while the Learner sorts Words.

function checkWordId(wordId: unknown): asserts wordId is string {
  if (typeof wordId !== "string") throw new Error("Invalid Word id");
}

/** Biết rồi. */
export async function markWordKnownAction(wordId: string) {
  checkWordId(wordId);
  const { learner } = await requireLearner();
  await core.markWordKnown(learner.id, wordId);
}

/** Takes Biết rồi back; false when the Card made by it has been reviewed since. */
export async function unmarkWordKnownAction(wordId: string): Promise<boolean> {
  checkWordId(wordId);
  const { learner } = await requireLearner();
  return core.unmarkWordKnown(learner.id, wordId);
}

/** Để sau: puts the Word at the end of the Learner's Learn Sessions. */
export async function skipWordAction(wordId: string) {
  checkWordId(wordId);
  const { learner } = await requireLearner();
  await core.skipWord(learner.id, wordId);
}

/** Makes the Words of a finished lesson the Learner's Cards; gives the lá it earned. */
export async function finishLessonAction(
  results: LessonResult[],
): Promise<{ ok: true; xp: number } | { ok: false; error: string }> {
  if (
    !Array.isArray(results) ||
    !results.every(
      (r) =>
        typeof r?.wordId === "string" && typeof r.missed === "boolean",
    )
  ) {
    throw new Error("Invalid lesson results");
  }
  const { learner } = await requireLearner();
  try {
    const xp = await core.finishLesson(
      learner.id,
      results.map(({ wordId, missed }) => ({ wordId, missed })),
    );
    return { ok: true, xp };
  } catch (error) {
    if (error instanceof NewWordLimitError) {
      return { ok: false, error: "Hôm nay bạn đã học đủ số từ mới tối đa. Hãy quay lại vào ngày mai." };
    }
    throw error;
  }
}
