"use client";

import { createContext, use } from "react";

/** What the frame's DictionaryProvider offers the pages inside it. */
export type DictionaryActions = {
  /**
   * Opens the Dictionary over the page. From the list `listId`, a Word
   * written in it goes into that list unless the Learner picks another.
   */
  openDictionary: (listId?: string) => void;
};

export const DictionaryContext = createContext<DictionaryActions>({
  openDictionary: () => {},
});

/** Opens the Dictionary over the page, from anywhere in the frame. */
export function useOpenDictionary() {
  return use(DictionaryContext).openDictionary;
}
