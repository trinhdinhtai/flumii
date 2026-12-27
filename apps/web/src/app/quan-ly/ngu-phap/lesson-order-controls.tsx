"use client";

import { useTransition } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { IconButton } from "../luyen-nghe/icon-button";
import { moveGrammarLessonAction } from "./actions";

/** Moves one Grammar Lesson up or down in its level. */
export function LessonOrderControls({
  lesson,
  first,
  last,
}: {
  lesson: { id: string; title: string };
  first: boolean;
  last: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const move = (direction: "up" | "down") =>
    startTransition(() => moveGrammarLessonAction(lesson.id, direction));

  return (
    <div className="flex shrink-0 items-center pr-2 sm:gap-1">
      <IconButton
        label={`Đưa “${lesson.title}” lên trên`}
        hint="Lên trên"
        disabled={first || pending}
        onClick={() => move("up")}
      >
        <ArrowUp aria-hidden />
      </IconButton>
      <IconButton
        label={`Đưa “${lesson.title}” xuống dưới`}
        hint="Xuống dưới"
        disabled={last || pending}
        onClick={() => move("down")}
      >
        <ArrowDown aria-hidden />
      </IconButton>
    </div>
  );
}
