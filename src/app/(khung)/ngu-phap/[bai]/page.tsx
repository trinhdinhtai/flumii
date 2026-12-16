import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BoldText } from "@/components/bold-text";
import { PageSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { WordAudioButton } from "@/components/word-audio-button";
import type { GrammarPathLevel } from "@/core";
import { boldRuns } from "@/core/grammar-text";
import { cn } from "@/lib/utils";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { LEVEL_NAMES } from "../labels";

type Props = PageProps<"/ngu-phap/[bai]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = await core.grammarLesson((await params).bai);
  return { title: `${lesson?.title ?? "Bài ngữ pháp"} · Ngữ pháp · Flumii` };
}

export default function GrammarLessonPage({ params }: Props) {
  return (
    <div className="flex w-full max-w-2xl flex-col gap-10">
      {/* The way back is the breadcrumb in the frame's bar (@thanh). */}
      <Suspense fallback={<PageSkeleton />}>
        <Lesson params={params} />
      </Suspense>
    </div>
  );
}

async function Lesson({ params }: { params: Props["params"] }) {
  const [{ learner }, { bai }] = await Promise.all([requireLearner(), params]);
  const [lesson, path] = await Promise.all([core.grammarLesson(bai), core.grammarPath()]);
  if (!lesson) notFound();
  const place = placeIn(path, bai);

  return (
    <>
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="secondary">
            <span className="sr-only">Trình độ </span>
            {lesson.level}
          </Badge>
          <span>{LEVEL_NAMES[lesson.level]}</span>
          {place && (
            <span className="ml-auto tabular-nums">
              Bài {place.number}/{place.count}
            </span>
          )}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-balance md:text-3xl">{lesson.title}</h1>
      </header>

      <section aria-labelledby="giai-thich" className="flex flex-col gap-4">
        <h2 id="giai-thich" className="text-base font-semibold tracking-tight">
          Giải thích
        </h2>
        <div className="flex max-w-prose flex-col gap-4 text-base leading-7">
          {lesson.explanation.split("\n\n").map((paragraph, i) => (
            <p key={i} className="whitespace-pre-line text-pretty">
              <BoldText parts={boldRuns(paragraph)} />
            </p>
          ))}
        </div>
      </section>

      <section aria-labelledby="vi-du" className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="vi-du" className="text-base font-semibold tracking-tight">
            Câu ví dụ
          </h2>
          <p className="text-sm text-muted-foreground tabular-nums">{lesson.examples.length} câu</p>
        </div>
        <ol className="flex flex-col divide-y divide-border rounded-2xl bg-card ring-1 ring-foreground/10">
          {lesson.examples.map((example, i) => (
            <li key={i} className="flex items-start gap-3 px-4 py-4 md:gap-4 md:px-5">
              <span aria-hidden className="w-4 shrink-0 pt-0.5 text-right text-sm text-muted-foreground tabular-nums">
                {i + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <p className="text-base leading-relaxed md:text-lg" lang="en">
                  <BoldText parts={example.parts} marked />
                </p>
                <p className="text-sm text-muted-foreground">{example.vietnamese}</p>
              </div>
              <WordAudioButton word={example} accent={learner.accent} className="-my-1 shrink-0" />
            </li>
          ))}
        </ol>
      </section>

      {place && (place.previous || place.next) && (
        <nav aria-label="Bài khác" className="grid gap-3 border-t pt-6 sm:grid-cols-2">
          {place.previous && <SiblingLink lesson={place.previous} direction="previous" />}
          {place.next && <SiblingLink lesson={place.next} direction="next" />}
        </nav>
      )}
    </>
  );
}

type Sibling = { slug: string; title: string };

/** Where the lesson `slug` sits on the path: its number in its level, and the lessons either side of it. */
function placeIn(path: GrammarPathLevel[], slug: string) {
  const all = path.flatMap(({ lessons }) => lessons);
  const at = all.findIndex((lesson) => lesson.slug === slug);
  const level = path.find(({ lessons }) => lessons.some((lesson) => lesson.slug === slug));
  if (at === -1 || !level) return null;
  return {
    number: level.lessons.findIndex((lesson) => lesson.slug === slug) + 1,
    count: level.lessons.length,
    previous: all[at - 1] as Sibling | undefined,
    next: all[at + 1] as Sibling | undefined,
  };
}

function SiblingLink({ lesson, direction }: { lesson: Sibling; direction: "previous" | "next" }) {
  const next = direction === "next";
  const Arrow = next ? ArrowRight : ArrowLeft;
  return (
    <Link
      href={`/ngu-phap/${lesson.slug}`}
      className={cn(
        "group flex items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none transition-[box-shadow] duration-200 ease-out hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50",
        next ? "flex-row-reverse text-right sm:col-start-2" : "",
      )}
    >
      <Arrow
        aria-hidden
        className={cn(
          "size-4 shrink-0 transition-transform duration-200 ease-out",
          next ? "text-primary group-hover:translate-x-0.5" : "text-muted-foreground group-hover:-translate-x-0.5",
        )}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm text-muted-foreground">{next ? "Bài tiếp" : "Bài trước"}</span>
        <span className="font-medium text-pretty">{lesson.title}</span>
      </span>
    </Link>
  );
}
