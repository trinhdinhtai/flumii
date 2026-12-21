"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { createDeckAction, type DeckFormState } from "../../deck-actions";
import { DeckFields } from "../../deck-fields";

const initialState: DeckFormState = { error: null };

export function CreateDeckForm({
  courseSlug,
  levels,
}: {
  courseSlug: string;
  levels: { value: string; label: string }[];
}) {
  const [state, formAction, pending] = useActionState(
    createDeckAction.bind(null, courseSlug),
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <DeckFields levels={levels} disabled={pending} />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          Tạo bản nháp
        </Button>
        <p aria-live="polite" className="text-sm text-destructive">
          {state.error}
        </p>
      </div>
    </form>
  );
}
