"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Topic } from "@flumii/core";
import { createPassageAction, type CreatePassageState } from "../actions";
import { PassageDetailsFields } from "../passage-details-fields";

const initialState: CreatePassageState = { error: null };

export function CreatePassageForm({ topics }: { topics: Topic[] }) {
  const [state, formAction, pending] = useActionState(
    createPassageAction,
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <PassageDetailsFields topics={topics} disabled={pending} />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="passage-english">Bản tiếng Anh</Label>
          <Textarea
            id="passage-english"
            name="english"
            required
            rows={12}
            placeholder="Dán hoặc gõ đoạn văn tiếng Anh."
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="passage-vietnamese">Bản tiếng Việt</Label>
          <Textarea
            id="passage-vietnamese"
            name="vietnamese"
            required
            rows={12}
            placeholder="Dán hoặc gõ bản dịch tiếng Việt."
          />
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Mỗi bên được tách thành câu ở chỗ xuống dòng và sau dấu chấm, chấm hỏi,
        chấm than. Bạn có thể gộp hoặc tách câu ở bước sau.
      </p>
      <div className="flex items-center gap-4">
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
