"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import {
  LibraryWordExistsError,
  LibraryWordInputError,
  PARTS_OF_SPEECH,
  WordInDeckError,
  type LibraryWord,
} from "@flumii/core";
import { core } from "@/server/core";
import { requireOperator } from "@/server/session";
import { wordFrom, wordInputMessage } from "../thu-vien-tu/word-form";

/**
 * Where adding a Word to a Deck is at: asking for a term and part of
 * speech, offering the Library Word that has them, or writing a new one.
 * `added` is the term just added, and `round` changes with every step so
 * the form starts afresh.
 */
export type AddWordState = { round: number; error?: string; added?: string } & (
  | { step: "find" }
  | { step: "existing"; word: LibraryWord }
  | { step: "new"; term: string; partOfSpeech: string }
);

const IN_DECK = "Bộ đã có từ này.";

/**
 * One step of adding a Word to the Curated Deck `slug`, picked by the
 * form's `intent`: "find" looks the term up in the library, "add" adds the
 * Library Word `wordId`, "create" writes a new one, and "cancel" starts over.
 */
export async function addWordAction(
  slug: string,
  previous: AddWordState,
  formData: FormData,
): Promise<AddWordState> {
  const operator = await requireOperator();
  const round = previous.round + 1;
  const intent = formData.get("intent");

  if (intent === "find") {
    const { term, partOfSpeech } = wordFrom(formData);
    if (!term.trim() || !PARTS_OF_SPEECH.includes(partOfSpeech)) {
      return { ...previous, round, error: "Hãy nhập từ và chọn loại từ." };
    }
    const word = await operator.findLibraryWord(term, partOfSpeech);
    return word
      ? { round, step: "existing", word }
      : { round, step: "new", term, partOfSpeech };
  }

  if (intent === "add" && previous.step === "existing") {
    try {
      await operator.addWordToDeck(slug, previous.word.id);
    } catch (error) {
      if (!(error instanceof WordInDeckError)) throw error;
      return { ...previous, round, error: IN_DECK };
    }
    refresh();
    return { round, step: "find", added: previous.word.term };
  }

  if (intent === "create") {
    const input = wordFrom(formData);
    let wordId: string;
    try {
      wordId = await operator.addNewWordToDeck(slug, input);
    } catch (error) {
      if (error instanceof LibraryWordExistsError) {
        return { round, step: "existing", word: error.word };
      }
      if (error instanceof LibraryWordInputError) {
        return {
          round,
          step: "new",
          term: input.term,
          partOfSpeech: input.partOfSpeech,
          error: wordInputMessage(error),
        };
      }
      throw error;
    }
    // The new Word's audio is made once the Operator has the answer.
    after(() => core.generateWordAudio([wordId]));
    refresh();
    return { round, step: "find", added: input.term.trim() };
  }

  return { round, step: "find" };
}

/** Moves the Word `wordId` of the Deck `slug` to `index`, counted from 0. */
export async function moveDeckWordAction(
  slug: string,
  wordId: string,
  index: number,
): Promise<void> {
  const operator = await requireOperator();
  await operator.moveWordInDeck(slug, wordId, index);
  refresh();
}

/** Takes the Word `wordId` out of the Deck `slug`. */
export async function removeDeckWordAction(
  slug: string,
  wordId: string,
): Promise<void> {
  const operator = await requireOperator();
  await operator.removeWordFromDeck(slug, wordId);
  refresh();
}
