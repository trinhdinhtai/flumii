"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { NewWordContext, type NewWord } from "@/app/new-word-context";
import { NewWordDialog } from "@/app/tu-vung/personal-word-controls";
import { useWordLists } from "@/app/use-word-lists";

/**
 * The form to write a Personal Word, or with `canDraftWords` to have AI draft
 * one, over whatever page the Learner is on: opened with useNewWord.
 */
export function NewWordProvider({
  children,
  canDraftWords,
}: {
  children: ReactNode;
  canDraftWords: boolean;
}) {
  const [newWord, setNewWord] = useState<(NewWord & { n: number }) | null>(null);
  const [open, setOpen] = useState(false);

  const addWord = useCallback((word: NewWord) => {
    setNewWord((last) => ({ ...word, n: (last?.n ?? 0) + 1 }));
    setOpen(true);
  }, []);
  const actions = useMemo(
    () => ({ addWord, addingWord: open, canDraftWords }),
    [addWord, open, canDraftWords],
  );

  return (
    <NewWordContext value={actions}>
      {children}
      {newWord && (
        <NewWordForm
          // A new form each time it is asked for.
          key={newWord.n}
          open={open}
          onOpenChange={setOpen}
          word={newWord}
          canDraft={canDraftWords}
        />
      )}
    </NewWordContext>
  );
}

/** NewWordDialog with the Learner's lists to save to. */
function NewWordForm(props: Omit<React.ComponentProps<typeof NewWordDialog>, "lists">) {
  const { lists } = useWordLists();
  return <NewWordDialog {...props} lists={lists} />;
}
