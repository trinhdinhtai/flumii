"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  DeckTopicTakenError,
  LevelNotOnScaleError,
  type CuratedDeckDetails,
} from "@flumii/core";
import { requireOperator } from "@/server/session";

export type DeckFormState = { error: string | null; saved?: boolean };

const MISSING = "Hãy chọn chủ đề và trình độ.";

function detailsFrom(formData: FormData): CuratedDeckDetails | null {
  const level = formData.get("level");
  const topicKey = formData.get("topicKey");
  if (typeof level !== "string" || !level) return null;
  if (typeof topicKey !== "string" || !topicKey) return null;
  return { level, topicKey };
}

function deckErrorMessage(error: unknown): string {
  if (error instanceof DeckTopicTakenError) {
    return "Khoá học đã có bộ từ của chủ đề này ở trình độ này.";
  }
  if (error instanceof LevelNotOnScaleError) {
    return "Trình độ này không thuộc thang của khoá học.";
  }
  throw error;
}

export async function createDeckAction(
  courseSlug: string,
  _previous: DeckFormState,
  formData: FormData,
): Promise<DeckFormState> {
  const operator = await requireOperator();
  const details = detailsFrom(formData);
  if (!details) return { error: MISSING };
  let slug: string;
  try {
    slug = await operator.createDraftDeck(courseSlug, details);
  } catch (error) {
    return { error: deckErrorMessage(error) };
  }
  redirect(`/quan-ly/khoa-hoc/${courseSlug}/${slug}`);
}

export async function editDeckAction(
  slug: string,
  _previous: DeckFormState,
  formData: FormData,
): Promise<DeckFormState> {
  const operator = await requireOperator();
  const details = detailsFrom(formData);
  if (!details) return { error: MISSING };
  try {
    await operator.editCuratedDeck(slug, details);
  } catch (error) {
    return { error: deckErrorMessage(error) };
  }
  refresh();
  return { error: null, saved: true };
}

export async function publishDeckAction(slug: string): Promise<void> {
  const operator = await requireOperator();
  await operator.publishCuratedDeck(slug);
  refresh();
}

export async function hideDeckAction(slug: string): Promise<void> {
  const operator = await requireOperator();
  await operator.hideCuratedDeck(slug);
  refresh();
}

export async function deleteDraftDeckAction(
  courseSlug: string,
  slug: string,
): Promise<void> {
  const operator = await requireOperator();
  await operator.deleteDraftDeck(slug);
  redirect(`/quan-ly/khoa-hoc/${courseSlug}`);
}
