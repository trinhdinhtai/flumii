"use client";

import { useRef } from "react";
import type { DictionaryWord, WordListSummary } from "@flumii/core";
import { SaveWordMenu } from "@/app/tu-vung/word-list-controls";

/**
 * SaveWordMenu for a Word the Dictionary found: `update` gets the Word as it
 * is once saved to a list or taken out of one, and `reload` is called for
 * `lists` when that list was made just now.
 */
export function SaveFoundWord<Found extends DictionaryWord>({
  word,
  lists,
  reload,
  update,
}: {
  word: Found;
  lists: WordListSummary[];
  reload: () => Promise<void>;
  update: (word: Found) => void;
}) {
  /** The lists that hold it, up to date even when two are ticked before the first is saved. */
  const holding = useRef(word.listIds);
  return (
    <SaveWordMenu
      word={word}
      lists={lists}
      holding={word.listIds}
      onSaved={(listId, into) => {
        const others = holding.current.filter((id) => id !== listId);
        holding.current = into ? [...others, listId] : others;
        update({ ...word, listIds: holding.current });
        // A list made just now has to be fetched for its name.
        if (!lists.some((list) => list.id === listId)) void reload();
      }}
    />
  );
}
