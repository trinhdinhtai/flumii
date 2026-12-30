"use client";

import { createContext, use, type RefObject } from "react";

/** A Personal Word to start writing. */
export type NewWord = {
  term: string;
  /** Whether AI drafts it at once, with an example of its own. */
  draft: boolean;
  /** An example to start with, when it is written by hand. */
  example?: string;
  exampleTranslation?: string;
  /** The list picked first, "Đã lưu" when left out. */
  listId?: string;
  /** Where focus goes once the form closes, when what opened it is gone by then. */
  returnTo?: RefObject<HTMLElement | null>;
};

/** What NewWordProvider offers the page inside it. */
export type NewWordActions = {
  /** Opens the form to write a Personal Word into a list the Learner picks. */
  addWord: (word: NewWord) => void;
  /** Whether that form is open. */
  addingWord: boolean;
  /** Whether AI is set up to draft Words. */
  canDraftWords: boolean;
};

export const NewWordContext = createContext<NewWordActions>({
  addWord: () => {},
  addingWord: false,
  canDraftWords: false,
});

/** What the NewWordProvider around offers. */
export function useNewWord() {
  return use(NewWordContext);
}
