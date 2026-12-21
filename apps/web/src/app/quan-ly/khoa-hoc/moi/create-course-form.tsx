"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { createCourseAction, type CourseFormState } from "../actions";
import { CourseFields } from "../course-fields";

const initialState: CourseFormState = { error: null };

export function CreateCourseForm() {
  const [state, formAction, pending] = useActionState(
    createCourseAction,
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <CourseFields disabled={pending} />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          Tạo khoá học
        </Button>
        <p aria-live="polite" className="text-sm text-destructive">
          {state.error}
        </p>
      </div>
    </form>
  );
}
