"use server";

import { refresh } from "next/cache";
import {
  AiNotConfiguredError,
  MAX_DRAFTED_TERM_LENGTH,
  personalWordFrom,
  WordDraftFailedError,
  WordDraftLimitError,
  WordDraftNoneError,
  WordDraftTermError,
  WORD_DRAFTS_PER_DAY,
  type WordDraft,
} from "@flumii/core";
import { core } from "@/server/core";
import { makeAudioSoon } from "@/server/word-audio-soon";
import { requireLearner } from "@/server/session";
import { personalWordRefusal, type PersonalWordFormState } from "./personal-word-form";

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

/** What having AI draft a term gave: Word Drafts, or why not, and the tries left today. */
export type WordDraftResult =
  | { drafts: WordDraft[]; remaining: number; error?: never }
  | { error: string; remaining?: number; drafts?: never };

/**
 * Word Drafts of `term` written by AI for the Learner to pick from, taking
 * one of their tries of the day; nothing is saved.
 */
export async function draftWordsAction(term: string): Promise<WordDraftResult> {
  if (typeof term !== "string") throw new Error("Invalid term");
  const { learner } = await requireLearner();
  try {
    const { drafts, remaining } = await core.draftWords(learner.id, term);
    return { drafts, remaining };
  } catch (error) {
    if (error instanceof WordDraftTermError) {
      return { error: `Hãy nhập từ cần soạn, tối đa ${MAX_DRAFTED_TERM_LENGTH} ký tự.` };
    }
    if (error instanceof WordDraftLimitError) {
      const when = new Intl.DateTimeFormat("vi-VN", {
        timeZone: learner.timezone,
        hour: "2-digit",
        minute: "2-digit",
      }).format(error.resetsAt);
      return {
        error: `Bạn đã dùng hết ${WORD_DRAFTS_PER_DAY} lượt AI soạn từ hôm nay. Có lượt mới lúc ${when}; bạn vẫn tự điền được.`,
        remaining: 0,
      };
    }
    if (error instanceof AiNotConfiguredError) {
      return { error: "AI soạn từ chưa được bật. Bạn vẫn tự điền được." };
    }
    if (error instanceof WordDraftNoneError) {
      return {
        error:
          error.has.length > 0
            ? "Từ điển đã có từ này. Hãy tra lại trong từ điển, hoặc tự điền nếu bạn cần loại từ khác."
            : "Không tìm thấy từ này trong tiếng Anh. Hãy kiểm tra lại chính tả, hoặc tự điền nếu bạn chắc từ đúng.",
      };
    }
    if (!(error instanceof WordDraftFailedError)) console.error(error);
    return { error: "AI chưa soạn được từ này và lượt này không bị tính. Hãy thử lại hoặc tự điền." };
  }
}

/** How many more times the Learner may have AI draft Words today; null without AI. */
export async function wordDraftAllowanceAction(): Promise<number | null> {
  if (!core.canDraftWords) return null;
  const { learner } = await requireLearner();
  return (await core.wordDraftAllowance(learner.id)).remaining;
}
