import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight, Pencil } from "lucide-react";
import { PageSkeleton } from "@/components/loading";
import { ScrollToTop } from "@/components/scroll-to-top";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { GrammarLessonInPath, GrammarLevel, GrammarPathLevel } from "@flumii/core";
import { GRAMMAR_PASS_PERCENT } from "@flumii/core/grammar-pass";
import { explanationGroups, explanationSections, type ExplanationSection } from "@flumii/core/grammar-text";
import { cn } from "@/lib/utils";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { LEVEL_NAMES } from "../labels";
import { LINK_CARD } from "../link-card";
import { ExampleList } from "./example-list";
import { ExplanationBlocks, ExplanationGroups, groupId } from "./explanation-blocks";
import { LessonContents, type ContentsItem } from "./lesson-contents";
import { LessonSection } from "./lesson-section";

type Props = PageProps<"/ngu-phap/[bai]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = await core.grammarLesson((await params).bai);
  return { title: `${lesson?.title ?? "Bài ngữ pháp"} · Ngữ pháp · Flumii` };
}

export default function GrammarLessonPage({ params }: Props) {
  return (
    <div className="w-full max-w-7xl">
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
  const { intro, sections } = splitIntro(explanationSections(lesson.explanation));
  const contents: ContentsItem[] = [
    ...(intro.length > 0 ? [{ id: DEFINITION_ID, title: "Định nghĩa" }] : []),
    ...sections.flatMap((section, i) => [
      { id: sectionId(i), title: section.heading! },
      ...explanationGroups(section.blocks).flatMap(({ label }, j) =>
        label === null ? [] : [{ id: groupId(sectionId(i), j), title: label, nested: true }],
      ),
    ]),
    { id: EXAMPLES_ID, title: "Câu ví dụ" },
    ...(lesson.exerciseCount > 0 ? [{ id: EXERCISES_ID, title: "Bài tập" }] : []),
  ];

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_12rem] xl:grid-cols-[minmax(0,1fr)_13rem] xl:gap-16">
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

        <div className="flex flex-col gap-14 pt-2">
          {sections.map((section, i) => (
            <LessonSection key={i} id={sectionId(i)} title={section.heading!}>
              <ExplanationGroups id={sectionId(i)} blocks={section.blocks} />
            </LessonSection>
          ))}
          <ExampleList id={EXAMPLES_ID} examples={lesson.examples} accent={learner.accent} />
          {lesson.exerciseCount > 0 && (
            <LessonSection id={EXERCISES_ID} title="Bài tập">
              <Exercises slug={lesson.slug} standing={place?.lesson ?? null} />
            </LessonSection>
          )}
        </div>

        <div className="pt-4">
          <LessonEnd level={lesson.level} place={place} />
        </div>
      </article>

      <aside className="hidden lg:block">
        {/* Sticks right where it starts, under the bar (61px) and the page's padding, so it does not move as the page scrolls. */}
        <div className="sticky top-[calc(61px+--spacing(6))]">
          <LessonContents items={contents} />
        </div>
      </aside>
      <ScrollToTop />
    </div>
  );
}

function sectionId(i: number) {
  return `phan-${i + 1}`;
}

/**
 * What the explanation says before its first heading, read as the Định
 * nghĩa card under the header, and the sections after it. With no heading at
 * all, the whole explanation is that opening.
 */
function splitIntro(all: ExplanationSection[]) {
  const [first, ...rest] = all;
  if (first?.heading === null) return { intro: first.blocks, sections: rest };
  return { intro: [], sections: all };
}

type Sibling = Pick<GrammarLessonInPath, "slug" | "title"> & { level: GrammarLevel };
type Place = ReturnType<typeof placeIn>;

/** Where the lesson `slug` sits on the path: its number in its level, and the lessons either side of it. */
function placeIn(path: GrammarPathLevel[], slug: string) {
  const all = path.flatMap(({ level, lessons }) => lessons.map((lesson) => ({ ...lesson, level })));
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
 * The way into the lesson's exercises, the whole card a link: to begin
 * them, pick them up where they were left, or do them again, with the best
 * score so far and whether it completed the lesson, or that the Learner knows it.
 */
function Exercises({
  slug,
  standing,
}: {
  slug: string;
  standing: Pick<GrammarLessonInPath, "status" | "completed" | "known" | "best"> | null;
}) {
  const status = standing?.status ?? "not-started";
  const best = standing?.best ?? null;
  const toComplete = standing?.known
    ? `Bạn đã biết bài này. Đạt từ ${GRAMMAR_PASS_PERCENT}% để chuyển thành hoàn thành.`
    : `Đạt từ ${GRAMMAR_PASS_PERCENT}% để hoàn thành bài.`;
  const action = { "not-started": "Luyện tập", "in-progress": "Làm tiếp", practiced: "Làm lại", completed: "Làm lại" }[status];
  return (
    <Link href={`/ngu-phap/${slug}/lam-bai`} className={cn(LINK_CARD, "hover:ring-primary/50")}>
      <span
        aria-hidden
        className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"
      >
        <Pencil className="size-5" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-lg leading-snug font-semibold">{action}</span>
        <span className="text-sm text-muted-foreground text-pretty tabular-nums">
          {best
            ? `Điểm cao nhất của bạn: đúng ${best.right}/${best.total} câu. ${
                standing?.completed ? "Bạn đã hoàn thành bài này." : toComplete
              }`
            : status === "in-progress"
              ? "Bạn đang làm dở, làm tiếp từ câu đang dừng."
              : standing?.known
                ? toComplete
                : "Mỗi câu trả lời một lần, có đáp án và giải thích ngay."}
        </span>
      </span>
    </Link>
  );
}

/**
 * Where to go once the lesson is read: a card each for the lessons either
 * side of it, alike but for the next one's yellow arrow, and that one first
 * on phones; after the last lesson, the way back to the path.
 */
function LessonEnd({ level, place }: { level: GrammarLevel; place: Place }) {
  const next = place?.next;
  const previous = place?.previous;
  return (
    <nav aria-label="Bài khác" className={cn("grid gap-3", previous && "sm:grid-cols-2")}>
      <Link href={next ? `/ngu-phap/${next.slug}` : "/ngu-phap"} className={cn(LINK_CARD, "justify-between sm:order-last")}>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="text-sm text-muted-foreground">
            {next ? "Bài tiếp theo" : "Bạn đã tới bài cuối"}
            {next && next.level !== level && ` · ${next.level} ${LEVEL_NAMES[next.level]}`}
          </span>
          <span className="leading-snug font-medium text-pretty">{next ? next.title : "Về lộ trình ngữ pháp"}</span>
        </span>
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
        >
          <ArrowRight className="size-5" />
        </span>
      </Link>
      {previous && (
        <Link href={`/ngu-phap/${previous.slug}`} className={LINK_CARD}>
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-transform duration-200 ease-out group-hover:-translate-x-0.5 motion-reduce:transition-none"
          >
            <ArrowLeft className="size-5" />
          </span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-sm text-muted-foreground">Bài trước</span>
            <span className="leading-snug font-medium text-pretty">{previous.title}</span>
          </span>
        </Link>
      )}
    </nav>
  );
}
