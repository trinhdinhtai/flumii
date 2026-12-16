import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton, TOPIC_GRID } from "@/components/loading";
import type { GrammarLessonInPath } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { LESSON_ICONS, LEVEL_NAMES, lessonIconOf } from "./labels";

export const metadata: Metadata = { title: "Ngữ pháp · Flumii" };

export default function GrammarPage() {
  return (
    <div className="@container flex w-full flex-col gap-8">
      <header className="flex max-w-xl flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">Ngữ pháp</h1>
        <p className="text-muted-foreground text-pretty">
          Mỗi bài giải thích một điểm ngữ pháp bằng tiếng Việt, kèm câu ví dụ để nghe. Học theo thứ tự hoặc mở bài nào
          cũng được.
        </p>
      </header>
      <Suspense fallback={<PageSkeleton />}>
        <GrammarPath />
      </Suspense>
    </div>
  );
}

/** The published Grammar Lessons, a grid of cards for each level, in the order the Operator set. */
async function GrammarPath() {
  await requireLearner();
  const path = await core.grammarPath();
  if (path.length === 0) {
    return (
      <p className="rounded-2xl bg-card p-6 text-muted-foreground ring-1 ring-foreground/10">
        Chưa có bài ngữ pháp nào. Bài mới sẽ hiện ở đây khi được đăng.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-10">
      {path.map(({ level, lessons }) => (
        <section key={level} aria-labelledby={`trinh-do-${level}`} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h2 id={`trinh-do-${level}`} className="text-lg font-semibold tracking-tight">
              <span className="sr-only">Trình độ </span>
              {level} {LEVEL_NAMES[level]}
            </h2>
            <p className="text-sm text-muted-foreground tabular-nums">{lessons.length} bài</p>
          </div>
          <ol className={TOPIC_GRID}>
            {lessons.map((lesson, index) => (
              <li key={lesson.slug}>
                <LessonCard lesson={lesson} number={index + 1} />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function LessonCard({ lesson, number }: { lesson: GrammarLessonInPath; number: number }) {
  const Icon = LESSON_ICONS[lessonIconOf(lesson.title)];
  return (
    <Link
      href={`/ngu-phap/${lesson.slug}`}
      className="group flex h-full flex-col rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none transition-[box-shadow] duration-200 ease-out hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50 motion-safe:transition-[box-shadow,scale] motion-safe:active:scale-[0.99]"
    >
      <span className="flex items-start gap-3">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground transition-colors duration-200 ease-out group-hover:text-primary"
        >
          <Icon className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5">
          <span className="flex items-baseline justify-between gap-3">
            <span className="font-semibold tracking-tight text-pretty">{lesson.title}</span>
            <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">Bài {number}</span>
          </span>
          {lesson.summary && (
            <span className="line-clamp-2 text-sm text-muted-foreground text-pretty">{lesson.summary}</span>
          )}
        </span>
      </span>
    </Link>
  );
}
