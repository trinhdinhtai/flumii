"use client";

import { useActionState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createTopicAction, type CreateTopicState } from "./actions";

const initialState: CreateTopicState = { error: null };

export function CreateTopicForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    async (previous: CreateTopicState, formData: FormData) => {
      const next = await createTopicAction(previous, formData);
      if (!next.error) formRef.current?.reset();
      return next;
    },
    initialState,
  );

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2">
      <Label htmlFor="topic-name">Thêm chủ đề</Label>
      <div className="flex gap-2">
        <Input
          id="topic-name"
          name="name"
          required
          maxLength={60}
          placeholder="Ví dụ: Tài chính & Kế toán"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "topic-name-error" : undefined}
          className="max-w-xs"
        />
        <Button type="submit" disabled={pending}>
          Thêm
        </Button>
      </div>
      <p
        id="topic-name-error"
        aria-live="polite"
        className="min-h-5 text-sm text-destructive"
      >
        {state.error}
      </p>
    </form>
  );
}
