"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  BlankTitleError,
  GrammarExampleAudioError,
  GrammarExampleError,
  GrammarExerciseError,
  GrammarExercisePointError,
  GrammarLessonIncompleteError,
  TtsNotConfiguredError,
  type GrammarLessonInput,
} from "@flumii/core";
import { requireOperator } from "@/server/session";
import {
  grammarAudioFailureMessage,
  grammarBlockerMessage,
  grammarExerciseProblemMessage,
  isGrammarLevel,
  untaughtPointMessage,
} from "./labels";

export type FormState = { error: string | null };

const BLANK_TITLE = "Hãy nhập tên bài.";
const NO_LEVEL = "Hãy chọn trình độ của bài.";

/** Starts a draft Grammar Lesson from the title and level a form gives, then opens it. */
export async function createGrammarLessonAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const operator = await requireOperator();
  const level = formData.get("level");
  if (!isGrammarLevel(level)) return { error: NO_LEVEL };
  let id: string;
  try {
    ({ id } = await operator.createGrammarLesson({ title: String(formData.get("title") ?? ""), level }));
  } catch (error) {
    if (error instanceof BlankTitleError) return { error: BLANK_TITLE };
    throw error;
  }
  redirect(`/quan-ly/ngu-phap/${id}`);
}

export type SaveState = FormState & { saved?: boolean };

/** Saves everything of the Grammar Lesson `id`, a draft or one Learners can already see. */
export async function saveGrammarLessonAction(id: string, input: GrammarLessonInput): Promise<SaveState> {
  const operator = await requireOperator();
  if (!isGrammarLevel(input.level)) return { error: NO_LEVEL };
  try {
    await operator.saveGrammarLesson(id, input);
  } catch (error) {
    if (error instanceof BlankTitleError) return { error: BLANK_TITLE };
    if (error instanceof GrammarExampleError) {
      const which = error.positions.map((p) => p + 1).join(", ");
      return {
        error: `Câu ví dụ ${which} có dấu ** chưa đóng. Mỗi phần tô đậm cần ** ở cả đầu và cuối, ví dụ: She **is reading** a book.`,
      };
    }
    if (error instanceof GrammarExerciseError) {
      return { error: error.problems.map(grammarExerciseProblemMessage).join(" ") };
    }
    if (error instanceof GrammarExercisePointError) {
      return { error: error.untaught.map(untaughtPointMessage).join(" ") };
    }
    if (error instanceof GrammarLessonIncompleteError) {
      const reasons = error.reasons.map(grammarBlockerMessage).join(" ");
      return { error: `Bài đã đăng phải luôn đủ nội dung, kể cả khi đang ẩn, nên chưa lưu được. ${reasons}` };
    }
    if (error instanceof GrammarExampleAudioError) {
      const which = error.failed.map(grammarAudioFailureMessage).join("; ");
      return { error: `Chưa tạo được audio cho ${which}, nên chưa lưu gì. Hãy thử lưu lại sau ít phút.` };
    }
    if (error instanceof TtsNotConfiguredError) {
      return { error: "Câu ví dụ mới cần audio nhưng chưa cấu hình dịch vụ đọc giọng, nên chưa lưu được." };
    }
    throw error;
  }
  refresh();
  return { error: null, saved: true };
}

export type AudioState = { error: string | null; made: number; failed: string[] };

/** Makes every audio file the draft `id` is missing. */
export async function generateGrammarAudioAction(id: string): Promise<AudioState> {
  const operator = await requireOperator();
  try {
    const run = await operator.generateGrammarAudio(id);
    refresh();
    return { error: null, made: run.made, failed: run.failed.map(grammarAudioFailureMessage) };
  } catch (error) {
    if (error instanceof TtsNotConfiguredError) {
      return {
        error: "Chưa cấu hình dịch vụ đọc giọng và nơi lưu audio nên chưa tạo được audio.",
        made: 0,
        failed: [],
      };
    }
    throw error;
  }
}

/** Publishes the Grammar Lesson `id`, or says everything that still stops it. */
export async function publishGrammarLessonAction(id: string): Promise<{ reasons: string[] }> {
  const operator = await requireOperator();
  const result = await operator.publishGrammarLesson(id);
  if (!result.published) return { reasons: result.reasons.map(grammarBlockerMessage) };
  refresh();
  return { reasons: [] };
}

/** Hides the published Grammar Lesson `id` from Learners until it is published again. */
export async function hideGrammarLessonAction(id: string): Promise<void> {
  const operator = await requireOperator();
  await operator.hideGrammarLesson(id);
  refresh();
}

/** Moves the Grammar Lesson `id` one place up or down in its level. */
export async function moveGrammarLessonAction(id: string, direction: "up" | "down"): Promise<void> {
  const operator = await requireOperator();
  await operator.moveGrammarLesson(id, direction);
  refresh();
}
