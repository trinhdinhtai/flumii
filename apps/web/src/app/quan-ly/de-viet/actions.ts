"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  AiNotConfiguredError,
  isWordRange,
  MAX_WRITING_PROMPTS_PER_RUN,
  WritingPromptCountError,
  WritingPromptGenerationError,
  WritingPromptHasWritingsError,
  WritingPromptInputError,
  type WritingPromptBatch,
  type WritingPromptBatchEstimate,
  type WritingPromptDraftResult,
  type WritingPromptInput,
  type WritingPromptProblem,
} from "@flumii/core";
import { requireOperator } from "@/server/session";
import { isWritingLevel, isWritingTopic, isWritingType, writingPromptProblemMessage } from "./labels";

export type WritingPromptFormState = { errors: string[]; saved?: boolean };

/** The errors to show for `input`, or for what the core refused in `save`. */
async function trySave(input: WritingPromptInput, save: () => Promise<void>): Promise<string[]> {
  const errors = [
    ...(isWritingLevel(input.level) ? [] : ["Hãy chọn trình độ của đề."]),
    ...(isWritingType(input.type) ? [] : ["Hãy chọn dạng bài của đề."]),
    ...(isWritingTopic(input.topic) ? [] : ["Hãy chọn chủ đề của đề."]),
  ];
  // Without a level, type or topic the core is not asked, so the rest is checked here.
  if (errors.length > 0) {
    const problems: WritingPromptProblem[] = [
      ...(input.english.trim() ? [] : (["blank-english"] as const)),
      ...(input.vietnamese.trim() ? [] : (["blank-vietnamese"] as const)),
      ...(isWordRange(input.minWords, input.maxWords) ? [] : (["word-range"] as const)),
    ];
    return [...errors, ...problems.map(writingPromptProblemMessage)];
  }
  try {
    await save();
    return [];
  } catch (error) {
    if (error instanceof WritingPromptInputError) return error.problems.map(writingPromptProblemMessage);
    throw error;
  }
}

/** Creates a draft Writing Prompt from what the Operator wrote, then opens it. */
export async function createWritingPromptAction(input: WritingPromptInput): Promise<WritingPromptFormState> {
  const operator = await requireOperator();
  let id = "";
  const errors = await trySave(input, async () => {
    id = await operator.createWritingPrompt(input);
  });
  if (errors.length > 0) return { errors };
  redirect(`/quan-ly/de-viet/${id}`);
}

/** Saves every part of the Writing Prompt `id`. */
export async function saveWritingPromptAction(id: string, input: WritingPromptInput): Promise<WritingPromptFormState> {
  const operator = await requireOperator();
  const errors = await trySave(input, () => operator.saveWritingPrompt(id, input));
  if (errors.length > 0) return { errors };
  refresh();
  return { errors: [], saved: true };
}

/** Publishes the Writing Prompt `id`, or shows it again after hiding. */
export async function publishWritingPromptAction(id: string): Promise<void> {
  const operator = await requireOperator();
  await operator.publishWritingPrompt(id);
  refresh();
}

/** Hides the published Writing Prompt `id` from Learners. */
export async function hideWritingPromptAction(id: string): Promise<void> {
  const operator = await requireOperator();
  await operator.hideWritingPrompt(id);
  refresh();
}

/**
 * Deletes the Writing Prompt `id`, then goes back to the list. Returns why
 * when it is kept.
 */
export async function deleteWritingPromptAction(id: string): Promise<{ error: string }> {
  const operator = await requireOperator();
  try {
    await operator.deleteWritingPrompt(id);
  } catch (error) {
    if (error instanceof WritingPromptHasWritingsError) {
      return { error: "Đã có người học viết bài cho đề này nên không xoá được. Bạn có thể ẩn đề." };
    }
    throw error;
  }
  redirect("/quan-ly/de-viet");
}

/** The batch of Writing Prompts the form asks AI for, or null when it is incomplete. */
function batchFrom(formData: FormData): WritingPromptBatch | null {
  const type = formData.get("type");
  const level = formData.get("level");
  const topic = formData.get("topic");
  const count = Number(formData.get("count"));
  const idea = formData.get("idea");
  if (!isWritingType(type) || !isWritingLevel(level) || !isWritingTopic(topic) || !Number.isInteger(count)) {
    return null;
  }
  return { type, level, topic, count, idea: typeof idea === "string" ? idea : undefined };
}

const BATCH_ERROR = `Hãy chọn dạng bài, trình độ, chủ đề và số đề (1 đến ${MAX_WRITING_PROMPTS_PER_RUN}).`;

export type EstimateWritingPromptsResult =
  | { estimate: WritingPromptBatchEstimate; error?: undefined }
  | { error: string; estimate?: undefined };

/** What drafting the form's Writing Prompts would cost, worked out without AI. */
export async function estimateWritingPromptsAction(formData: FormData): Promise<EstimateWritingPromptsResult> {
  const operator = await requireOperator();
  const batch = batchFrom(formData);
  if (!batch) return { error: BATCH_ERROR };
  try {
    return { estimate: await operator.estimateWritingPromptBatch(batch) };
  } catch (error) {
    return { error: generationErrorMessage(error) };
  }
}

export type GenerateWritingPromptsResult =
  | { run: WritingPromptDraftResult; error?: undefined }
  | { error: string; run?: undefined };

/** Drafts the form's Writing Prompts with AI. */
export async function generateWritingPromptsAction(formData: FormData): Promise<GenerateWritingPromptsResult> {
  const operator = await requireOperator();
  const batch = batchFrom(formData);
  if (!batch) return { error: BATCH_ERROR };
  try {
    const run = await operator.generateWritingPrompts(batch);
    refresh();
    return { run };
  } catch (error) {
    return { error: generationErrorMessage(error) };
  }
}

function generationErrorMessage(error: unknown): string {
  if (error instanceof AiNotConfiguredError) return "Chưa cấu hình AI nên chưa soạn đề được.";
  if (error instanceof WritingPromptCountError) return BATCH_ERROR;
  if (error instanceof WritingPromptGenerationError) {
    return "AI lỗi hoặc viết chưa đạt nên chưa tạo đề nào. Bạn hãy thử lại sau ít phút.";
  }
  throw error;
}
