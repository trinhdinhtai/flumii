"use client";

import { debounce, parseAsString, useQueryStates } from "nuqs";
import { WordSearch } from "@/components/word-search";

/** How long after the last keystroke the address follows. */
const DEBOUNCE_MS = 300;

/**
 * The search box of the Từ điển page. The address keeps what the Learner
 * looks up as `tu`, and the part of speech of the Word they chose as `loai`,
 * which the page shows; so a reload or Back keeps both. Choosing a Word is a
 * step of its own for Back, and so is looking up another after it.
 */
export function DictionarySearch() {
  const [{ tu, loai }, setQuery] = useQueryStates(
    { tu: parseAsString.withDefault(""), loai: parseAsString },
    { shallow: false, scroll: false },
  );

  return (
    <WordSearch
      text={tu}
      onTextChange={(text) =>
        void setQuery(
          { tu: text, loai: null },
          loai !== null
            ? { history: "push" }
            : // Cleared, the box empties the address at once.
              { limitUrlUpdates: text ? debounce(DEBOUNCE_MS) : undefined },
        )
      }
      chosen={loai !== null}
      onChoose={(word) =>
        void setQuery({ tu: word.term, loai: word.partOfSpeech }, { history: "push" })
      }
      className="h-11"
    />
  );
}
