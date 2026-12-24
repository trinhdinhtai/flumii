"use client";

import { createContext, use } from "react";

/** What the frame's DictionaryProvider offers the pages inside it. */
export type DictionaryActions = {
  /** Opens the Dictionary over the page. */
  openDictionary: () => void;
};

export const DictionaryContext = createContext<DictionaryActions>({
  openDictionary: () => {},
});

/** Opens the Dictionary over the page, from anywhere in the frame. */
export function useOpenDictionary() {
  return use(DictionaryContext).openDictionary;
}
