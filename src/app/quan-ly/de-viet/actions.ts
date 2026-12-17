"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  isWordRange,
  WritingPromptHasWritingsError,
  WritingPromptInputError,
  type WritingPromptInput,
  type WritingPromptProblem,
} from "@/core";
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
