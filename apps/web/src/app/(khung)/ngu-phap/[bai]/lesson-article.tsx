import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ScrollToTop } from "@/components/scroll-to-top";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { Accent, GrammarLessonListed, GrammarLessonToStudy, GrammarLevel, GrammarPathLevel } from "@flumii/core";
import { explanationGroups, explanationSections, type ExplanationSection } from "@flumii/core/grammar-text";
import { cn } from "@/lib/utils";
import { LEVEL_NAMES } from "../labels";
import { LINK_CARD } from "../link-card";
import { ExampleList } from "./example-list";
import { ExplanationBlocks, ExplanationGroups, groupId } from "./explanation-blocks";
import { LessonContents, type ContentsItem } from "./lesson-contents";
import { LessonSection } from "./lesson-section";

const EXAMPLES_ID = "vi-du";
const EXERCISES_ID = "bai-tap";
const DEFINITION_ID = "dinh-nghia";

/**
 * A Grammar Lesson as it is read, by a Learner or a Visitor: its
 * explanation, its examples said in `accent`, `exercises` as the way into
 * them, then the lessons either side of it on `path`.
 */
export function LessonArticle({
  lesson,
  path,
  accent,
  exercises,
}: {
  lesson: GrammarLessonToStudy;
  path: GrammarPathLevel<GrammarLessonListed>[];
  accent: Accent;
  exercises: ReactNode;
}) {
  const place = placeIn(path, lesson.slug);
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
          <ExampleList id={EXAMPLES_ID} examples={lesson.examples} accent={accent} />
          {lesson.exerciseCount > 0 && (
            <LessonSection id={EXERCISES_ID} title="Bài tập">
              {exercises}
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

type Sibling = Pick<GrammarLessonListed, "slug" | "title"> & { level: GrammarLevel };
type Place = ReturnType<typeof placeIn>;

/** Where the lesson `slug` sits on the path: its number in its level, and the lessons either side of it. */
function placeIn(path: GrammarPathLevel<GrammarLessonListed>[], slug: string) {
  const all = path.flatMap(({ level, lessons }) => lessons.map((lesson) => ({ ...lesson, level })));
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
