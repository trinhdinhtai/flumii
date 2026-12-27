"use client";

import { useActionState, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import {
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import type { LibraryWordInput } from "@flumii/core";
import {
  deleteLibraryWordAction,
  editLibraryWordAction,
  type WordFormState,
} from "../actions";
import { ContentFields, TermFields } from "../word-fields";
import { HAS_CARDS } from "../word-form";

const initialState: WordFormState = { error: null };

/** Every field of the Library Word `id`, saved with one button. */
export function EditLibraryWordForm({
  id,
  word,
  deckCount,
}: {
  id: string;
  word: LibraryWordInput;
  deckCount: number;
}) {
  const [dirty, setDirty] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (previous: WordFormState, formData: FormData) => {
      const next = await editLibraryWordAction(id, previous, formData);
      if (next.saved) setDirty(false);
      return next;
    },
    initialState,
  );
  const fieldProps = { word, disabled: pending, onChange: () => setDirty(true) };

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <TermFields {...fieldProps} />
      <ContentFields {...fieldProps} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!dirty || pending}>
          Lưu từ
        </Button>
        <p aria-live="polite" className="text-sm">
          {state.error ? (
            <span className="text-destructive">{state.error}</span>
          ) : state.saved && !dirty ? (
            <span className="text-muted-foreground">Đã lưu.</span>
          ) : (
            deckCount > 1 && (
              <span className="text-muted-foreground">
                Thay đổi áp dụng cho cả {deckCount} bộ từ chứa từ này.
              </span>
            )
          )}
        </p>
      </div>
    </form>
  );
}

/**
 * Deletes the Library Word `id` once the Operator confirms; a Word some
 * Learner has a Card for can't be deleted.
 */
export function DeleteLibraryWordButton({
  id,
  hasCards,
}: {
  id: string;
  hasCards: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (hasCards) {
    return (
      <p className="text-sm text-muted-foreground">
        {HAS_CARDS} Bạn vẫn sửa được nội dung hoặc gỡ từ khỏi từng bộ.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <ResponsiveDialog alert>
        <ResponsiveDialogTrigger
          render={<Button variant="destructive" className="self-start" disabled={pending} />}
        >
          <Trash2 />
          Xoá khỏi thư viện
        </ResponsiveDialogTrigger>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>Xoá từ này khỏi thư viện?</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              Từ sẽ bị xoá hẳn và gỡ khỏi mọi bộ từ đang chứa nó, không khôi
              phục được.
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter>
            <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  setError((await deleteLibraryWordAction(id)).error);
                })
              }
            >
              Xoá
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
