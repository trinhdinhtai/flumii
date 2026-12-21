"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  MAX_WORD_LIST_NAME,
  MAX_WORD_LISTS,
  SavedListError,
  WordListLimitError,
  WordListNameError,
  WordListNotFoundError,
  WordNotFoundError,
} from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { MY_LISTS_PATH } from "@/app/tu-vung-labels";

export type WordListFormState = { error: string | null };

function checkId(id: unknown): asserts id is string {
  if (typeof id !== "string") throw new Error("Invalid id");
}

function nameFrom(formData: FormData): string {
  const name = formData.get("name");
  return typeof name === "string" ? name : "";
}

/** What to tell the Learner when a list could not be made or changed. */
function listErrorMessage(error: unknown): string {
  if (error instanceof WordListNameError) {
    return `Tên danh sách cần có chữ và dài tối đa ${MAX_WORD_LIST_NAME} ký tự.`;
  }
  if (error instanceof WordListLimitError) {
    return `Bạn đã có đủ ${MAX_WORD_LISTS} danh sách. Hãy xoá bớt một danh sách để tạo thêm.`;
  }
  if (error instanceof WordListNotFoundError) {
    return "Không tìm thấy danh sách này.";
  }
  if (error instanceof WordNotFoundError) {
    return "Không tìm thấy từ này.";
  }
  if (error instanceof SavedListError) {
    return "Không thể đổi tên hay xoá danh sách “Đã lưu”.";
  }
  throw error;
}

export async function createWordListAction(
  _previous: WordListFormState,
  formData: FormData,
): Promise<WordListFormState> {
  const { learner } = await requireLearner();
  try {
    await core.createWordList(learner.id, nameFrom(formData));
  } catch (error) {
    return { error: listErrorMessage(error) };
  }
  refresh();
  return { error: null };
}

export async function renameWordListAction(
  listId: string,
  _previous: WordListFormState,
  formData: FormData,
): Promise<WordListFormState> {
  checkId(listId);
  const { learner } = await requireLearner();
  try {
    await core.renameWordList(learner.id, listId, nameFrom(formData));
  } catch (error) {
    return { error: listErrorMessage(error) };
  }
  refresh();
  return { error: null };
}

/** Deletes the list, then goes back to the Learner's lists. */
export async function deleteWordListAction(listId: string): Promise<WordListFormState> {
  checkId(listId);
  const { learner } = await requireLearner();
  try {
    await core.deleteWordList(learner.id, listId);
  } catch (error) {
    return { error: listErrorMessage(error) };
  }
  redirect(MY_LISTS_PATH);
}

/** Saves the Word to the list `listId`, or takes it out with `saved` false. */
export async function setWordSavedAction(
  wordId: string,
  listId: string,
  saved: boolean,
): Promise<WordListFormState> {
  checkId(wordId);
  checkId(listId);
  if (typeof saved !== "boolean") throw new Error("Invalid saved flag");
  const { learner } = await requireLearner();
  try {
    if (saved) await core.saveWord(learner.id, wordId, listId);
    else await core.removeWordFromList(learner.id, listId, wordId);
  } catch (error) {
    return { error: listErrorMessage(error) };
  }
  refresh();
  return { error: null };
}

export type CopyWordsState = WordListFormState & {
  /** Set once copied: how many Words were not in the other list yet. */
  added?: number;
};

/** Adds every Word of the list `fromListId` to the list `toListId`. */
export async function copyWordsToListAction(
  fromListId: string,
  toListId: string,
): Promise<CopyWordsState> {
  checkId(fromListId);
  checkId(toListId);
  const { learner } = await requireLearner();
  try {
    const added = await core.copyWordsToList(learner.id, fromListId, toListId);
    refresh();
    return { error: null, added };
  } catch (error) {
    return { error: listErrorMessage(error) };
  }
}

export type SaveToNewListState = WordListFormState & {
  /** Set once saved: whether the Word went to Đã lưu for want of room. */
  fellBack?: boolean;
  /** Set once saved: the list the Word went to. */
  listId?: string;
};

/** Makes a list and saves the Word to it, or to Đã lưu once all lists are taken. */
export async function saveWordToNewListAction(
  wordId: string,
  _previous: SaveToNewListState,
  formData: FormData,
): Promise<SaveToNewListState> {
  checkId(wordId);
  const { learner } = await requireLearner();
  try {
    const { fellBack, listId } = await core.saveWordToNewList(learner.id, wordId, nameFrom(formData));
    refresh();
    return { error: null, fellBack, listId };
  } catch (error) {
    return { error: listErrorMessage(error) };
  }
}
