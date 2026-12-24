"use client";

import { createContext, use } from "react";

/** What the frame's DictionaryProvider offers the pages inside it. */
export type DictionaryActions = {
  /** Opens the Dictionary over the page. */
  openDictionary: () => void;
  /**
   * Opens the form to write a Personal Word `term` into a list the Learner
   * picks; with `draft`, AI drafts it at once.
   */
  addWord: (term: string, draft: boolean) => void;
  /** Whether AI is set up to draft Words. */
  canDraftWords: boolean;
};

export const DictionaryContext = createContext<DictionaryActions>({
  openDictionary: () => {},
  addWord: () => {},
  canDraftWords: false,
});

/** What the frame's DictionaryProvider offers. */
export function useDictionary() {
  return use(DictionaryContext);
}

/** Opens the Dictionary over the page, from anywhere in the frame. */
export function useOpenDictionary() {
  return use(DictionaryContext).openDictionary;
}
