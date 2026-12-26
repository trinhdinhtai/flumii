"use server";

import { refresh } from "next/cache";
import { personalWordFrom } from "@flumii/core";
import { core } from "@/server/core";
import { makeAudioSoon } from "@/server/word-audio-soon";
import { requireLearner } from "@/server/session";
import { personalWordRefusal, type PersonalWordFormState } from "./personal-word-form";
import { draftWordsFor, type WordDraftResult } from "./word-drafts";

function checkId(id: unknown): asserts id is string {
  if (typeof id !== "string") throw new Error("Invalid id");
}

/** Writes a Personal Word into the Learner's list `listId`. */
export async function addPersonalWordAction(
  listId: string,
  _previous: PersonalWordFormState,
  formData: FormData,
): Promise<PersonalWordFormState> {
  checkId(listId);
  const { learner } = await requireLearner();
  const input = personalWordFrom((name) => formData.get(name));
  let wordId: string;
  try {
    wordId = await core.addPersonalWord(learner.id, listId, input);
  } catch (error) {
    return { ...personalWordRefusal(error), values: input };
  }
  await makeAudioSoon(wordId);
  refresh();
  return { error: null };
}

/** Changes the Learner's Personal Word `wordId`; its Card stays. */
export async function editPersonalWordAction(
  wordId: string,
  _previous: PersonalWordFormState,
  formData: FormData,
): Promise<PersonalWordFormState> {
  checkId(wordId);
  const { learner } = await requireLearner();
  const input = personalWordFrom((name) => formData.get(name));
  try {
    await core.editPersonalWord(learner.id, wordId, input);
  } catch (error) {
    return { ...personalWordRefusal(error), values: input };
  }
  // A new term lost its audio; it is made again.
  await makeAudioSoon(wordId);
  refresh();
  return { error: null };
}

/** Deletes the Learner's Personal Word `wordId`, from every list, with its Card. */
export async function deletePersonalWordAction(wordId: string): Promise<PersonalWordFormState> {
  checkId(wordId);
  const { learner } = await requireLearner();
  try {
    await core.deletePersonalWord(learner.id, wordId);
  } catch (error) {
    return personalWordRefusal(error);
  }
  refresh();
  return { error: null };
}

/**
 * Word Drafts of `term` written by AI for the Learner to pick from, taking
 * one of their tries of the day; nothing is saved.
 */
export async function draftWordsAction(term: string): Promise<WordDraftResult> {
  if (typeof term !== "string") throw new Error("Invalid term");
  const { learner } = await requireLearner();
  return draftWordsFor(learner, term);
}

/** How many more times the Learner may have AI draft Words today; null without AI. */
export async function wordDraftAllowanceAction(): Promise<number | null> {
  if (!core.canDraftWords) return null;
  const { learner } = await requireLearner();
  return (await core.wordDraftAllowance(learner.id)).remaining;
}
