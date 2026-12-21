import Link from "next/link";
import { ChevronRight, GraduationCap } from "lucide-react";
import type { Course, CuratedDeckSummary } from "@flumii/core";
import { Badge } from "@/components/ui/badge";
import { ProgressRing } from "@/components/progress-ring";
import { TOPIC_GRID } from "@/components/loading";
import { bandPath, levelLabel } from "@/app/tu-vung-labels";
import { deckProgress } from "@/app/tu-vung/deck-progress";

/** Where the Learner stands in every Deck: Words learned by Deck slug, and the Decks under way. */
export type LearnerDecks = {
  learned: Record<string, number>;
  studying: ReadonlySet<string>;
};

/** The levels of `course` that have published Decks among `decks`, easiest first. */
export function bandsOf(
  course: Course,
  decks: CuratedDeckSummary[],
  learner: LearnerDecks = { learned: {}, studying: new Set() },
) {
  return course.levels
    .map((level) => {
      const own = decks.filter(
        (d) => d.course.slug === course.slug && d.level === level,
      );
      return {
        level,
        ...deckProgress(own, learner.learned),
        studying: own.some((d) => learner.studying.has(d.slug)),
      };
    })
    .filter((band) => band.topicCount > 0);
}

/**
 * A Course with a card for each of its levels that has published Decks,
 * linking to that level's page, with how far the Learner has got in it.
 * Under its title, as on Từ vựng, unless the page heads it already.
 * Renders nothing for a Course with none.
 */
export function CourseBands({
  course,
  decks,
  learner,
  titled = true,
}: {
  course: Course;
  decks: CuratedDeckSummary[];
  learner: LearnerDecks;
  /** Whether the Course's title, with how far the Learner has got in it, heads the levels. */
  titled?: boolean;
}) {
  const bands = bandsOf(course, decks, learner);
  if (bands.length === 0) return null;
  const headingId = `khoa-hoc-${course.slug}`;

  return (
    <section
      aria-labelledby={titled ? headingId : undefined}
      aria-label={titled ? undefined : "Các trình độ"}
      className="flex flex-col gap-4"
    >
      {titled && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
          <h2 id={headingId} className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            {/* The same icon as the Course in a level's breadcrumb. */}
            <GraduationCap aria-hidden className="size-5 text-muted-foreground" />
            {course.title}
          </h2>
          <p className="text-sm text-muted-foreground tabular-nums">
            <LearnedText
              progress={deckProgress(
                decks.filter((d) => d.course.slug === course.slug),
                learner.learned,
              )}
            />
          </p>
        </div>
      )}
      <ul className={TOPIC_GRID}>
        {bands.map((band) => {
          const label = levelLabel(course.levelScale, band.level);
          return (
            <li key={band.level}>
              <Link
                href={bandPath(course.slug, band.level)}
                className="group relative flex h-full items-center gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none transition-[box-shadow,background-color] duration-200 ease-out hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50 motion-safe:transition-[box-shadow,background-color,scale] motion-safe:active:scale-[0.99]"
              >
                {/* On the card's top edge, as on a topic card. */}
                {band.studying && (
                  <Badge className="absolute -top-2.5 right-4">Đang học</Badge>
                )}
                {/* Each level's own share learned, so the cards differ by where the Learner stands. */}
                <ProgressRing
                  size="sm"
                  value={band.learnedCount}
                  max={band.wordCount}
                  label={`Tiến độ ${label}`}
                  valueText={`${band.learnedCount}/${band.wordCount} từ đã học`}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-semibold tracking-tight">{label}</span>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    <LearnedText progress={band} />
                  </span>
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * How far the Learner has got in a level or a Course, as its card or title
 * says it; before the first Word, how big it is.
 */
function LearnedText({ progress }: { progress: ReturnType<typeof deckProgress> }) {
  const { learnedCount, wordCount, topicCount } = progress;
  return learnedCount > 0 ? (
    <>
      Đã học <span className="whitespace-nowrap">{learnedCount}/{wordCount} từ</span>
    </>
  ) : (
    <>
      {topicCount} chủ đề, <span className="whitespace-nowrap">{wordCount} từ</span>
    </>
  );
}
