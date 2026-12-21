"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import {
  LibraryWordExistsError,
  LibraryWordHasCardsError,
  LibraryWordInputError,
} from "@flumii/core";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { core } from "@/server/core";
import { requireOperator } from "@/server/session";
import { HAS_CARDS, wordFrom, wordInputMessage } from "./word-form";

export type WordFormState = { error: string | null; saved?: boolean };

/**
 * Saves the Library Word `id` from the form, or says what is wrong with it:
 * a blank field, or the term and part of speech of another Library Word.
 */
export async function editLibraryWordAction(
  id: string,
  _previous: WordFormState,
  formData: FormData,
): Promise<WordFormState> {
  const operator = await requireOperator();
  try {
    await operator.editLibraryWord(id, wordFrom(formData));
  } catch (error) {
    if (error instanceof LibraryWordInputError) {
      return { error: wordInputMessage(error) };
    }
    if (error instanceof LibraryWordExistsError) {
      const { term, partOfSpeech } = error.word;
      return {
        error: `Thư viện đã có “${term}” (${partOfSpeechLabel(partOfSpeech)}).`,
      };
    }
    throw error;
  }
  // A new term lost its audio; it is made again once the Operator has the
  // answer.
  after(() => core.generateWordAudio([id]));
  refresh();
  return { error: null, saved: true };
}

/**
 * Deletes the Library Word `id` and goes back to content management.
 * Returns an error when a Learner has a Card for it.
 */
export async function deleteLibraryWordAction(
  id: string,
): Promise<{ error: string }> {
  const operator = await requireOperator();
  try {
    await operator.deleteLibraryWord(id);
  } catch (error) {
    if (!(error instanceof LibraryWordHasCardsError)) throw error;
    refresh();
    return { error: HAS_CARDS };
  }
  redirect("/quan-ly");
}
