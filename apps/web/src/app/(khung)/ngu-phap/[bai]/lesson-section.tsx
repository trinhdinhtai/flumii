import type { ReactNode } from "react";

/**
 * One part of a Grammar Lesson: its heading over what it holds, the full
 * width of the page. Parts have no numbers, since they are there to look
 * things up in, not to be done in order. `side` sits at the end of the
 * heading's line, as the examples' Hiện nghĩa switch.
 */
export function LessonSection({
  id,
  title,
  side,
  children,
}: {
  id: string;
  title: string;
  side?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-tieu-de`} className="flex min-w-0 scroll-mt-20 flex-col gap-5">
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 id={`${id}-tieu-de`} className="text-2xl font-semibold tracking-tight text-balance">
          {title}
        </h2>
        {side}
      </div>
      {children}
    </section>
  );
}
