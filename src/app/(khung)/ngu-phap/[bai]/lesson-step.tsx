import type { ReactNode } from "react";

/**
 * One step of a Grammar Lesson: its number in a ring, joined to the next
 * step by a hairline, beside its heading and what it holds. `side` sits at
 * the end of the heading's line, as the examples' Hiện nghĩa switch.
 */
export function LessonStep({
  id,
  number,
  title,
  last = false,
  side,
  children,
}: {
  id: string;
  number: number;
  title: string;
  last?: boolean;
  side?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-tieu-de`}
      className="grid scroll-mt-20 grid-cols-[1.75rem_minmax(0,1fr)] gap-x-4 md:gap-x-6"
    >
      <div aria-hidden className="flex flex-col items-center">
        <span className="flex size-7 items-center justify-center rounded-full bg-card text-sm font-medium text-muted-foreground tabular-nums ring-1 ring-foreground/10">
          {number}
        </span>
        {!last && <span className="my-2 w-px flex-1 bg-foreground/15" />}
      </div>
      <div className={last ? "flex min-w-0 flex-col gap-5" : "flex min-w-0 flex-col gap-5 pb-14"}>
        <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h2 id={`${id}-tieu-de`} className="text-xl font-semibold tracking-tight text-balance">
            {title}
          </h2>
          {side}
        </div>
        {children}
      </div>
    </section>
  );
}
