import { useCallback, useEffect, useState } from "react";
import type { WordListSummary } from "@flumii/core";

/** The Learner's Word Lists, null until they are here. */
export function useWordLists() {
  const [lists, setLists] = useState<WordListSummary[] | null>(null);
  const reload = useCallback(async () => {
    const response = await fetch("/api/tu-dien/so-tay").catch(() => null);
    if (response?.ok) setLists(await response.json());
  }, []);
  useEffect(() => {
    // Set only once the answer is here, not in the effect itself.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);
  return { lists, reload };
}
