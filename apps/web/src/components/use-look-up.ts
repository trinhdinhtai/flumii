import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { soughtTerm, type DictionaryWord, type LookUp } from "@flumii/core";

/** How long after the last keystroke the look-up runs. */
const DEBOUNCE_MS = 250;

/** What the Dictionary has for `sought`; no `found` when it could not be asked. */
type Answer = { sought: string; found?: LookUp };

async function ask(sought: string, offset: number, signal?: AbortSignal) {
  const query = new URLSearchParams({ tu: sought, "bo-qua": String(offset) });
  try {
    const response = await fetch(`/api/tu-dien?${query}`, { signal });
    if (response.ok) return (await response.json()) as LookUp;
  } catch {
    // Offline, or no longer wanted, which the caller knows.
  }
}

/**
 * What the Dictionary has for `text`, asked once it has stayed the same for
 * DEBOUNCE_MS, then page by page with `loadMore`. An answer that comes after
 * the text changed is dropped; until the new one comes, the Words of the last
 * that still match stay.
 */
export function useLookUp(text: string) {
  const sought = soughtTerm(text);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const loading = useRef(false);

  useEffect(() => {
    if (!sought) return;
    const asked = new AbortController();
    const timer = setTimeout(async () => {
      const found = await ask(sought, 0, asked.signal);
      if (!asked.signal.aborted) setAnswer({ sought, found });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      asked.abort();
    };
  }, [sought]);

  const answered = answer?.sought === sought;
  const found = answer?.found;
  const loaded = found?.words.length ?? 0;
  const hasMore = answered && !!found && !found.guessed && loaded < found.total;

  const loadMore = useCallback(async () => {
    if (!hasMore || loading.current) return;
    loading.current = true;
    const more = await ask(sought, loaded);
    loading.current = false;
    if (!more) return;
    // Drawn between frames, so the Learner goes on scrolling meanwhile.
    startTransition(() =>
      setAnswer((current) => {
        if (current?.sought !== sought || !current.found) return current;
        const have = new Set(current.found.words.map((word) => word.id));
        const words = [...current.found.words, ...more.words.filter((word) => !have.has(word.id))];
        // An empty page is the end, even if Words went away since the first.
        const total = more.words.length > 0 ? more.total : words.length;
        return { sought, found: { ...current.found, words, total } };
      }),
    );
  }, [hasMore, sought, loaded]);

  /** Changes a Word shown, such as once it was saved. */
  const update = useCallback((word: DictionaryWord) => {
    setAnswer((current) => {
      if (!current?.found) return current;
      const words = current.found.words.map((w) => (w.id === word.id ? word : w));
      return { ...current, found: { ...current.found, words } };
    });
  }, []);

  return {
    sought,
    /** Whether the answer for this very text is here. */
    answered,
    failed: answered && !found,
    guessed: answered && !!found?.guessed,
    total: found?.total ?? 0,
    words: sought
      ? (found?.words ?? []).filter((word) => answered || matchAt(word.term, sought) >= 0)
      : [],
    hasMore,
    loadMore,
    update,
  };
}

/**
 * Where `term` has `sought`, at the start of one of its words as the core
 * matches it, or -1.
 */
export function matchAt(term: string, sought: string) {
  return ` ${term.toLowerCase()}`.indexOf(` ${sought}`);
}
