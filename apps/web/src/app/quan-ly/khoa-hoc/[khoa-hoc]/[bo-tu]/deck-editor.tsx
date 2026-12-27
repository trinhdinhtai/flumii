"use client";

import { useActionState, useState, useTransition } from "react";
import { EyeOff, Send, Trash2 } from "lucide-react";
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
import type { CuratedDeckDetails, DeckState } from "@flumii/core";
import {
  deleteDraftDeckAction,
  editDeckAction,
  hideDeckAction,
  publishDeckAction,
  type DeckFormState,
} from "../../deck-actions";
import { DeckFields } from "../../deck-fields";

const initialState: DeckFormState = { error: null };

/** The Deck's title, level, Topic and description, saved with one button. */
export function EditDeckForm({
  slug,
  deck,
  levels,
}: {
  slug: string;
  deck: CuratedDeckDetails;
  levels: { value: string; label: string }[];
}) {
  const [dirty, setDirty] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (previous: DeckFormState, formData: FormData) => {
      const next = await editDeckAction(slug, previous, formData);
      if (next.saved) setDirty(false);
      return next;
    },
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <DeckFields
        levels={levels}
        deck={deck}
        disabled={pending}
        onChange={() => setDirty(true)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={!dirty || pending}>
          Lưu thông tin bộ từ
        </Button>
        <p aria-live="polite" className="text-sm">
          {state.error ? (
            <span className="text-destructive">{state.error}</span>
          ) : (
            state.saved && !dirty && (
              <span className="text-muted-foreground">Đã lưu.</span>
            )
          )}
        </p>
      </div>
    </form>
  );
}

/**
 * Publishes a draft or hidden Deck, or hides a published one once the
 * Operator confirms.
 */
export function DeckStateActions({
  slug,
  state,
  wordCount,
}: {
  slug: string;
  state: DeckState;
  wordCount: number;
}) {
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(action: (slug: string) => Promise<void>) {
    setFailed(false);
    startTransition(async () => {
      try {
        await action(slug);
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {state === "published" ? (
        <ResponsiveDialog alert>
          <ResponsiveDialogTrigger
            render={<Button variant="outline" className="self-start" disabled={pending} />}
          >
            <EyeOff />
            Ẩn bộ từ
          </ResponsiveDialogTrigger>
          <ResponsiveDialogContent>
            <ResponsiveDialogHeader>
              <ResponsiveDialogTitle>Ẩn bộ từ này?</ResponsiveDialogTitle>
              <ResponsiveDialogDescription>
                Bộ từ không còn hiện trong khoá học. Thẻ ôn tập người học đã có
                từ bộ này vẫn giữ nguyên. Bạn có thể đăng lại bất cứ lúc nào.
              </ResponsiveDialogDescription>
            </ResponsiveDialogHeader>
            <ResponsiveDialogFooter>
              <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
              <Button onClick={() => run(hideDeckAction)}>
                Ẩn bộ từ
              </Button>
            </ResponsiveDialogFooter>
          </ResponsiveDialogContent>
        </ResponsiveDialog>
      ) : (
        <>
          <Button
            className="self-start"
            disabled={pending}
            onClick={() => run(publishDeckAction)}
          >
            <Send />
            {state === "hidden" ? "Đăng lại bộ từ" : "Đăng bộ từ"}
          </Button>
          {wordCount === 0 && (
            <p className="text-sm text-muted-foreground">
              Bộ chưa có từ nào, người học sẽ thấy một bộ trống.
            </p>
          )}
        </>
      )}
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          Không đổi được trạng thái. Hãy thử lại.
        </p>
      )}
    </div>
  );
}

/** Deletes the draft Deck once the Operator confirms. */
export function DeleteDraftDeckButton({
  courseSlug,
  slug,
}: {
  courseSlug: string;
  slug: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <ResponsiveDialog alert>
      <ResponsiveDialogTrigger
        render={<Button variant="destructive" className="self-start" disabled={pending} />}
      >
        <Trash2 />
        Xoá bản nháp
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>Xoá bản nháp này?</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            Bộ từ sẽ bị xoá hẳn, không khôi phục được. Các từ trong bộ vẫn còn
            trong thư viện từ.
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogFooter>
          <ResponsiveDialogClose render={<Button variant="outline" />}>Huỷ</ResponsiveDialogClose>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              startTransition(() => deleteDraftDeckAction(courseSlug, slug))
            }
          >
            Xoá
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
