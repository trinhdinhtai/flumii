"use client";

import { useActionState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createGrammarLessonAction } from "./actions";
import { GrammarLevelField } from "./grammar-level-field";

/** Starts a draft Grammar Lesson from a grammar point and a level. */
export function CreateGrammarLessonForm() {
  const [state, formAction, pending] = useActionState(createGrammarLessonAction, { error: null });

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold tracking-tight">Soạn bài mới</h2>
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <div className="flex flex-col gap-2">
          <Label htmlFor="new-grammar-title">Điểm ngữ pháp</Label>
          <Input
            id="new-grammar-title"
            name="title"
            required
            maxLength={120}
            placeholder="Ví dụ: Thì hiện tại đơn"
            disabled={pending}
          />
        </div>
        <GrammarLevelField id="new-grammar-level" disabled={pending} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          <Plus />
          Tạo bản nháp
        </Button>
        <p aria-live="polite" className="text-sm text-destructive">
          {state.error}
        </p>
      </div>
    </form>
  );
}
