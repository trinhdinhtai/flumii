"use client";

import Link from "next/link";
import { useMemo, useRef } from "react";
import { ArrowRight, Check, ClipboardCheck, Search, SearchX } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";
import { BoldText } from "@/components/bold-text";
import { Button, buttonVariants } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import type { GrammarPathLevel, PlacementTestOffer } from "@flumii/core";
import { cn } from "@/lib/utils";
import { LEVEL_NAMES } from "./labels";
import { LevelNav } from "./level-nav";
import { searchPath, type FoundLevel, type NumberedLesson, type PathLesson } from "./path-search";

/** The anchor of a level's part of the path, which the level map links to. */
function levelId(level: string) {
  return `trinh-do-${level.toLowerCase()}`;
}

/**
 * A row whose one action opens the first lesson, with a search box at its end,
 * then one line running from the first lesson to the last, each level a station on
 * it and each lesson a numbered stop. Wide screens keep the levels in a column
 * beside it that follows the reading; narrower ones show them as a map above
 * it. The box keeps only the lessons that match, as the Learner
 * types: the whole path is already here, so nothing is asked of the server.
 * The term is the `tim` of the address, so a reload or Back keeps it. Each
 * level offers its Placement Test, of `tests`, but while searching for a lesson;
 * a Visitor is offered none.
 */
export function LessonPath({ path, tests = [] }: { path: GrammarPathLevel<PathLesson>[]; tests?: PlacementTestOffer[] }) {
  const [term, setTerm] = useQueryState("tim", parseAsString.withDefault(""));
  const box = useRef<HTMLInputElement>(null);
  const levels = useMemo(() => searchPath(path, term), [path, term]);
  const navItems = useMemo(
    () =>
      path
        .filter(({ level }) => levels.some((left) => left.level === level))
        .map(({ level, lessons }) => ({
          id: levelId(level),
          level,
          name: LEVEL_NAMES[level],
          count: lessons.length,
          // Done again or not, a lesson completed or known once stays done. A Visitor has nothing to count.
          done: lessons.some(({ status }) => status)
            ? lessons.filter(({ completed, known }) => completed || known).length
            : null,
        })),
    [path, levels],
  );
  const total = path.reduce((sum, { lessons }) => sum + lessons.length, 0);
  const found = levels.reduce((sum, { lessons }) => sum + lessons.length, 0);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
        <Link
          href={`/ngu-phap/${path[0].lessons[0].slug}`}
          className={cn(buttonVariants({ size: "lg" }), "group h-11 px-5")}
        >
          Bắt đầu từ bài 1
          <ArrowRight
            aria-hidden
            className="transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
          />
        </Link>
        <p className="text-sm text-muted-foreground tabular-nums">
          {total} bài
        </p>
        <div role="search" className="relative w-full sm:max-w-md lg:ml-auto lg:w-80">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            ref={box}
            type="search"
            value={term}
            onChange={(event) => void setTerm(event.target.value || null)}
            placeholder="Tìm bài, ví dụ: câu bị động"
            aria-label="Tìm bài ngữ pháp theo tên hoặc công thức"
            autoComplete="off"
            className="h-11 pl-9"
          />
          {/* The list changing as one types shows this to those who see it. */}
          <p role="status" className="sr-only">
            {term.trim() && `${found} bài khớp`}
          </p>
        </div>
      </div>

      {levels.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchX aria-hidden />
            </EmptyMedia>
            <EmptyTitle>Không có bài nào khớp</EmptyTitle>
            <EmptyDescription>Thử từ khoá khác hoặc ngắn hơn.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              onClick={() => {
                void setTerm(null);
                // The button goes with the message, so the typing goes on in the box.
                box.current?.focus();
              }}
            >
              Xoá từ khoá
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12 xl:gap-16">
          <aside className="lg:sticky lg:top-[calc(3.75rem+1px)] lg:self-start lg:pt-2">
            <LevelNav items={navItems} />
          </aside>
          <div className="min-w-0">
            {levels.map((level, i) => (
              <LevelPart
                key={level.level}
                level={level}
                test={term.trim() ? undefined : tests.find((test) => test.level === level.level)}
                first={i === 0}
                last={i === levels.length - 1}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** The path's line through one row: from the node's middle when `from`, to it when `to`, else right through. */
function Rail({ from = false, to = false, top }: { from?: boolean; to?: boolean; top: string }) {
  if (from && to) return null;
  return (
    <span
      aria-hidden
      className="absolute left-1/2 w-px -translate-x-1/2 bg-foreground/15"
      style={{ top: from ? top : 0, bottom: to ? `calc(100% - ${top})` : 0 }}
    />
  );
}

/** One level on the path: a station with its code, the level's name, the way into its Placement Test, then its lessons as stops. */
function LevelPart({
  level: { level, lessons },
  test,
  first,
  last,
}: {
  level: FoundLevel;
  test: PlacementTestOffer | undefined;
  first: boolean;
  last: boolean;
}) {
  const id = levelId(level);
  return (
    <section id={id} aria-labelledby={`${id}-tieu-de`} className="scroll-mt-16 md:scroll-mt-0">
      {!first && (
        <div aria-hidden className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 md:gap-x-6">
          <span className="relative h-12">
            <Rail top="0" />
          </span>
        </div>
      )}
      {/*
       * Stays under the frame's bar while this level's lessons scroll by, so
       * a lesson always shows its level; the next level's row pushes it out.
       */}
      <div className="sticky top-[calc(3.5rem+1px)] z-10 grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 bg-background after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-4 after:bg-linear-to-b after:from-background md:top-[calc(3.75rem+1px)] md:gap-x-6">
        <div className="relative flex justify-center py-2">
          <Rail from={first} top="2rem" />
          <span
            aria-hidden
            className="relative flex size-12 items-center justify-center rounded-xl bg-card text-base font-semibold tracking-tight ring-1 ring-foreground/15"
          >
            {level}
          </span>
        </div>
        <div className="flex min-w-0 flex-col justify-center py-2">
          <h2 id={`${id}-tieu-de`} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="text-2xl font-semibold tracking-tight">
              <span className="sr-only">Trình độ {level}: </span>
              {LEVEL_NAMES[level]}
            </span>
            <span className="text-sm font-normal text-muted-foreground tabular-nums">{lessons.length} bài</span>
          </h2>
        </div>
      </div>
      {test && (
        <div className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 md:gap-x-6">
          <span aria-hidden className="relative">
            <Rail top="0" />
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 pb-4">
            <Link
              href={`/ngu-phap/kiem-tra-dau-vao/${level.toLowerCase()}`}
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-4")}
            >
              <ClipboardCheck aria-hidden />
              {test.underWay ? "Làm tiếp bài kiểm tra" : "Kiểm tra đầu vào"}
              <span className="sr-only"> trình độ {level}</span>
            </Link>
            <p className="text-sm text-muted-foreground text-pretty tabular-nums">
              {test.underWay
                ? "Bạn đang làm dở, làm tiếp từ câu đang dừng."
                : `Đã có nền tảng? Làm ${test.total} câu để biết mình cần học bài nào.`}
            </p>
          </div>
        </div>
      )}
      <ol>
        {lessons.map((lesson, i) => (
          <li key={lesson.slug}>
            <LessonStop lesson={lesson} end={last && i === lessons.length - 1} />
          </li>
        ))}
      </ol>
    </section>
  );
}

/** What the path calls where a Learner is with a lesson they have begun. */
const STATUS_LABELS = { "in-progress": "Đang làm", practiced: "Đã luyện", completed: "Hoàn thành" };

/** What the path says of how a Learner stands with a lesson; null when they have not begun it and are not known to know it, or are a Visitor. */
function standingLabel({ status, completed, known }: NumberedLesson): string | null {
  if (completed && status === "in-progress") return "Hoàn thành · đang làm lại";
  if (known) return status === "in-progress" ? "Đã biết, đang làm" : "Đã biết";
  return !status || status === "not-started" ? null : STATUS_LABELS[status];
}

/**
 * One lesson on the path: its number in a ring on the line, a tick instead once
 * it is completed, or an outlined one while it is only known, beside its title, the sentence pattern it teaches and its
 * first sentence. The whole row opens it; the line stops at the very last.
 */
function LessonStop({ lesson, end }: { lesson: NumberedLesson; end: boolean }) {
  const { number, completed, known } = lesson;
  const label = standingLabel(lesson);
  const describedBy =
    [
      label && `${lesson.slug}-trang-thai`,
      lesson.formula && `${lesson.slug}-cau-truc`,
      lesson.summary && `${lesson.slug}-mo-ta`,
    ]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <Link
      href={`/ngu-phap/${lesson.slug}`}
      aria-labelledby={`${lesson.slug}-ten`}
      // Named by its title alone; its pattern and first sentence describe it,
      // so a list of the page's links reads as a list of lessons.
      aria-describedby={describedBy}
      className="group grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:gap-x-6"
    >
      <span aria-hidden className="relative flex justify-center pt-4">
        <Rail to={end} top="1.875rem" />
        <span
          className={cn(
            "relative flex size-7 items-center justify-center rounded-full text-xs font-medium tabular-nums",
            completed
              ? "bg-primary text-primary-foreground"
              : known
                ? "bg-background text-primary ring-1 ring-primary"
                : "bg-background text-muted-foreground ring-1 ring-foreground/15",
          )}
        >
          {completed || known ? <Check className="size-3.5" /> : number}
        </span>
      </span>
      <span className="-ml-4 my-0.5 flex min-w-0 items-center gap-4 rounded-xl px-4 py-3.5 ring-foreground/10 transition-[background-color,box-shadow] duration-200 ease-out group-hover:bg-card group-hover:ring-1">
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span id={`${lesson.slug}-ten`} className="font-semibold tracking-tight text-pretty">
            <span className="sr-only">Bài {number}: </span>
            {lesson.title}
          </span>
          {label && (
            <span
              id={`${lesson.slug}-trang-thai`}
              className={cn(
                "text-sm font-medium tabular-nums",
                lesson.status === "practiced" && !known ? "text-muted-foreground" : "text-primary",
              )}
            >
              {/* The tick alone would not tell those who do not see it. */}
              {label}
              {lesson.best && (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · điểm cao nhất {lesson.best.right}/{lesson.best.total}
                </span>
              )}
            </span>
          )}
          {lesson.formula && (
            <span
              id={`${lesson.slug}-cau-truc`}
              className="self-start rounded-lg bg-card px-2.5 py-1 text-sm leading-6 tracking-tight text-muted-foreground text-pretty ring-1 ring-foreground/10">
              <span className="sr-only">Công thức: </span>
              <BoldText parts={lesson.formula} marked />
            </span>
          )}
          {lesson.summary && (
            <span id={`${lesson.slug}-mo-ta`} className="line-clamp-2 text-sm text-muted-foreground text-pretty">
              {lesson.summary}
            </span>
          )}
        </span>
        <ArrowRight
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground opacity-0 transition-[opacity,translate] duration-200 ease-out group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
        />
      </span>
    </Link>
  );
}
