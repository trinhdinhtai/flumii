"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import type { LevelScale } from "@flumii/core";
import { editCourseAction, type CourseFormState } from "../actions";
import { CourseFields } from "../course-fields";

const initialState: CourseFormState = { error: null };

/** The Course's name and level scale, saved with one button. */
export function EditCourseForm({
  slug,
  title,
  levelScale,
  scaleLocked,
}: {
  slug: string;
  title: string;
  levelScale: LevelScale;
  scaleLocked: boolean;
}) {
  const [dirty, setDirty] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (previous: CourseFormState, formData: FormData) => {
      const next = await editCourseAction(slug, previous, formData);
      if (next.saved) setDirty(false);
      return next;
    },
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <CourseFields
        title={title}
        levelScale={levelScale}
        scaleLocked={scaleLocked}
        disabled={pending}
        onChange={() => setDirty(true)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={!dirty || pending}>
          Lưu khoá học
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
