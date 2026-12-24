import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { PageSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { GrammarLessonInPath, GrammarPathLevel } from "@flumii/core";
import { explanationSections, type ExplanationSection } from "@flumii/core/grammar-text";
import { cn } from "@/lib/utils";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { LEVEL_NAMES } from "../labels";
import { ExampleList } from "./example-list";
import { ExplanationBlocks, ExplanationGroups } from "./explanation-blocks";
import { LessonContents } from "./lesson-contents";
import { LessonStep } from "./lesson-step";

type Props = PageProps<"/ngu-phap/[bai]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = await core.grammarLesson((await params).bai);
  return { title: `${lesson?.title ?? "Bài ngữ pháp"} · Ngữ pháp · Flumii` };
}

export default function GrammarLessonPage({ params }: Props) {
  return (
    <div className="w-full max-w-5xl">
      {/* The way back is the breadcrumb in the frame's bar (@thanh). */}
      <Suspense fallback={<PageSkeleton />}>
        <Lesson params={params} />
      </Suspense>
    </div>
  );
}

const EXAMPLES_ID = "vi-du";
const EXERCISES_ID = "bai-tap";
const DEFINITION_ID = "dinh-nghia";

async function Lesson({ params }: { params: Props["params"] }) {
  const [{ learner }, { bai }] = await Promise.all([requireLearner(), params]);
  const [lesson, path] = await Promise.all([core.grammarLesson(bai), core.grammarPath(learner.id)]);
  if (!lesson) notFound();
  const place = placeIn(path, bai);
  const { intro, steps } = splitIntro(explanationSections(lesson.explanation));
  const contents = [
    ...(intro.length > 0 ? [{ id: DEFINITION_ID, title: "Định nghĩa" }] : []),
    ...steps.map((step, i) => ({ id: stepId(i), title: step.heading!, number: i + 1 })),
    { id: EXAMPLES_ID, title: "Câu ví dụ", number: steps.length + 1 },
    ...(lesson.exerciseCount > 0 ? [{ id: EXERCISES_ID, title: "Bài tập", number: steps.length + 2 }] : []),
  ];

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,42rem)_12rem] lg:gap-16 xl:grid-cols-[minmax(0,44rem)_13rem] xl:gap-20">
      <article className="flex min-w-0 flex-col gap-10">
        <header className="flex flex-col gap-4 border-b pb-8">
          <h1 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">{lesson.title}</h1>
          <div className="flex h-5 items-center gap-3 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <Badge variant="secondary">
                <span className="sr-only">Trình độ </span>
                {lesson.level}
              </Badge>
              {LEVEL_NAMES[lesson.level]}
            </span>
            {place && (
              <>
                <Separator orientation="vertical" />
                <span className="tabular-nums">
                  Bài {place.number}/{place.count}
                </span>
              </>
            )}
          </div>
        </header>

        {intro.length > 0 && (
          <section
            id={DEFINITION_ID}
            aria-labelledby={`${DEFINITION_ID}-tieu-de`}
            className="flex scroll-mt-20 flex-col gap-6 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 md:p-7"
          >
            <h2 id={`${DEFINITION_ID}-tieu-de`} className="text-sm font-medium text-muted-foreground">
              Định nghĩa
            </h2>
            <ExplanationBlocks blocks={intro} flat />
          </section>
        )}

        <div className="flex flex-col">
          {steps.map((step, i) => (
            <LessonStep key={i} id={stepId(i)} number={i + 1} title={step.heading!}>
              <ExplanationGroups blocks={step.blocks} />
            </LessonStep>
          ))}
          <ExampleList
            id={EXAMPLES_ID}
            number={steps.length + 1}
            examples={lesson.examples}
            accent={learner.accent}
            last={lesson.exerciseCount === 0}
          />
          {lesson.exerciseCount > 0 && (
            <LessonStep id={EXERCISES_ID} number={steps.length + 2} title="Bài tập" last>
              <Exercises slug={lesson.slug} count={lesson.exerciseCount} standing={place?.lesson ?? null} />
            </LessonStep>
          )}
        </div>

        <div className="pt-4">
          <LessonEnd place={place} />
        </div>
      </article>

      <aside className="hidden lg:block">
        <div className="sticky top-20">
          <LessonContents items={contents} />
        </div>
      </aside>
    </div>
  );
}

function stepId(i: number) {
  return `buoc-${i + 1}`;
}

/**
 * What the explanation says before its first heading, read as the Định
 * nghĩa card under the header, and its steps, each numbered. With no heading at all, the
 * whole explanation is that opening and only the examples are a step.
 */
function splitIntro(sections: ExplanationSection[]) {
  const [first, ...rest] = sections;
  if (first?.heading === null) return { intro: first.blocks, steps: rest };
  return { intro: [], steps: sections };
}

type Sibling = { slug: string; title: string };
type Place = ReturnType<typeof placeIn>;

/** Where the lesson `slug` sits on the path: its number in its level, and the lessons either side of it. */
function placeIn(path: GrammarPathLevel[], slug: string) {
  const all = path.flatMap(({ lessons }) => lessons);
  const at = all.findIndex((lesson) => lesson.slug === slug);
  const level = path.find(({ lessons }) => lessons.some((lesson) => lesson.slug === slug));
  if (at === -1 || !level) return null;
  return {
    lesson: all[at],
    number: level.lessons.findIndex((lesson) => lesson.slug === slug) + 1,
    count: level.lessons.length,
    previous: all[at - 1] as Sibling | undefined,
    next: all[at + 1] as Sibling | undefined,
  };
}

/**
 * The way into the lesson's exercises: to begin them, pick them up where
 * they were left, or do them again, with the best score so far.
 */
function Exercises({
  slug,
  count,
  standing,
}: {
  slug: string;
  count: number;
  standing: Pick<GrammarLessonInPath, "status" | "best"> | null;
}) {
  const status = standing?.status ?? "not-started";
  const best = standing?.best ?? null;
  const action = { "not-started": "Làm bài tập", "in-progress": "Làm tiếp", completed: "Làm lại" }[status];
  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:flex-row sm:items-center sm:justify-between md:p-6">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium tabular-nums">{count} câu trắc nghiệm</p>
        <p className="text-sm text-muted-foreground text-pretty tabular-nums">
          {best
            ? `Điểm cao nhất của bạn: đúng ${best.right}/${best.total} câu.`
            : status === "in-progress"
              ? "Bạn đang làm dở, làm tiếp từ câu đang dừng."
              : "Mỗi câu trả lời một lần, có đáp án và giải thích ngay."}
        </p>
      </div>
      <Link
        href={`/ngu-phap/${slug}/lam-bai`}
        className={cn(buttonVariants({ size: "lg" }), "group h-11 shrink-0 px-5")}
      >
        {action}
        <ArrowRight
          aria-hidden
          className="transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </Link>
    </div>
  );
}

/** Where to go once the lesson is read: the next lesson is the one action, or the path when this is the last. */
function LessonEnd({ place }: { place: Place }) {
  const next = place?.next;
  const previous = place?.previous;
  return (
    <nav aria-label="Bài khác" className="flex flex-col gap-6 border-t pt-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-sm text-muted-foreground">{next ? "Bài tiếp theo" : "Bạn đã tới bài cuối"}</p>
          <p className="font-medium text-pretty">{next ? next.title : "Xem lại lộ trình để chọn bài muốn ôn."}</p>
        </div>
        <Link
          href={next ? `/ngu-phap/${next.slug}` : "/ngu-phap"}
          className={cn(buttonVariants({ size: "lg", variant: next ? "default" : "outline" }), "group h-11 shrink-0 px-5")}
        >
          {next ? "Học bài tiếp" : "Về lộ trình"}
          <ArrowRight
            aria-hidden
            className="transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
          />
        </Link>
      </div>
      {previous && (
        <Link
          href={`/ngu-phap/${previous.slug}`}
          className="group -mx-2 flex items-center gap-2 self-start rounded-lg px-2 py-1 text-sm text-muted-foreground outline-none transition-colors duration-200 ease-out hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeft aria-hidden className="size-4 transition-transform duration-200 ease-out group-hover:-translate-x-0.5" />
          <span className="min-w-0 truncate">Bài trước: {previous.title}</span>
        </Link>
      )}
    </nav>
  );
}
