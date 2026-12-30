"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  AiNotConfiguredError,
  MAX_PASSAGES_PER_RUN,
  PassageCountError,
  type PassageBatch,
  type PassageBatchEstimate,
  type PassageDetails,
  type PassageRun,
  type Side,
} from "@flumii/core";
import { requireOperator } from "@/server/session";
import { blockerMessage, isLength, isLevel, isUuid } from "./labels";

export type CreatePassageState = { error: string | null };

function detailsFrom(formData: FormData): PassageDetails | null {
  const level = formData.get("level");
  const length = formData.get("length");
  const topicId = formData.get("topicId");
  if (!isLevel(level) || !isLength(length)) return null;
  if (typeof topicId !== "string" || !isUuid(topicId)) return null;
  return { level, length, topicId };
}

export async function createPassageAction(
  _previous: CreatePassageState,
  formData: FormData,
): Promise<CreatePassageState> {
  const operator = await requireOperator();
  const details = detailsFrom(formData);
  if (!details) {
    return { error: "Hãy chọn trình độ, độ dài và chủ đề." };
  }
  const english = String(formData.get("english") ?? "");
  const vietnamese = String(formData.get("vietnamese") ?? "");
  if (!english.trim() || !vietnamese.trim()) {
    return { error: "Hãy nhập cả bản tiếng Anh và bản tiếng Việt." };
  }
  const id = await operator.createPassage({ ...details, english, vietnamese });
  redirect(`/quan-ly/bai-doc/${id}`);
}

export async function setPassageDetailsAction(
  id: string,
  formData: FormData,
): Promise<void> {
  const operator = await requireOperator();
  const details = detailsFrom(formData);
  if (!details) throw new Error("Missing level, length or Topic");
  await operator.setDraftPassageDetails(id, details);
  refresh();
}

export async function editSentenceAction(
  id: string,
  side: Side,
  position: number,
  text: string,
): Promise<void> {
  const operator = await requireOperator();
  await operator.editDraftSentence(id, side, position, text);
  refresh();
}

export async function mergeSentencesAction(
  id: string,
  side: Side,
  position: number,
): Promise<void> {
  const operator = await requireOperator();
  await operator.mergeDraftSentences(id, side, position);
  refresh();
}

export async function splitSentenceAction(
  id: string,
  side: Side,
  position: number,
  text: string,
  at: number,
): Promise<void> {
  const operator = await requireOperator();
  // The Operator may split text they have not saved yet, so save it first.
  // Saving tidies its spaces, which would move `at`: tidy each piece here
  // and cut where the first one ends.
  const tidy = (piece: string) =>
    piece.normalize("NFC").trim().replace(/\s+/g, " ");
  const before = tidy(text.slice(0, at));
  const after = tidy(text.slice(at));
  await operator.editDraftSentence(id, side, position, `${before} ${after}`);
  await operator.splitDraftSentence(id, side, position, before.length);
  refresh();
}

export type PublishPassageState = { reasons: string[] };

export async function publishPassageAction(
  id: string,
): Promise<PublishPassageState> {
  const operator = await requireOperator();
  const result = await operator.publishPassage(id);
  if (!result.published) {
    return { reasons: result.reasons.map(blockerMessage) };
  }
  refresh();
  return { reasons: [] };
}

export async function deletePassageAction(id: string): Promise<void> {
  const operator = await requireOperator();
  await operator.deleteDraftPassage(id);
  redirect("/quan-ly/bai-doc");
}

/** The batch of Passages a form asks AI for, or null when it is incomplete. */
function batchFrom(formData: FormData): PassageBatch | null {
  const details = detailsFrom(formData);
  const count = Number(formData.get("count"));
  if (!details || !Number.isInteger(count)) return null;
  return { ...details, count };
}

const BATCH_ERROR = `Hãy chọn trình độ, độ dài, chủ đề và số bài (1 đến ${MAX_PASSAGES_PER_RUN}).`;

export type EstimatePassagesResult =
  | { estimate: PassageBatchEstimate; error?: undefined }
  | { error: string; estimate?: undefined };

export async function estimatePassagesAction(
  formData: FormData,
): Promise<EstimatePassagesResult> {
  const operator = await requireOperator();
  const batch = batchFrom(formData);
  if (!batch) return { error: BATCH_ERROR };
  try {
    return { estimate: await operator.estimatePassageBatch(batch) };
  } catch (error) {
    return { error: generationErrorMessage(error) };
  }
}

export type GeneratePassagesResult =
  | { run: PassageRun; error?: undefined }
  | { error: string; run?: undefined };

export async function generatePassagesAction(
  formData: FormData,
): Promise<GeneratePassagesResult> {
  const operator = await requireOperator();
  const batch = batchFrom(formData);
  if (!batch) return { error: BATCH_ERROR };
  try {
    const run = await operator.generatePassages(batch);
    refresh();
    return { run };
  } catch (error) {
    return { error: generationErrorMessage(error) };
  }
}

function generationErrorMessage(error: unknown): string {
  if (error instanceof AiNotConfiguredError) {
    return "Chưa cấu hình AI nên chưa sinh bài được.";
  }
  if (error instanceof PassageCountError) return BATCH_ERROR;
  throw error;
}
