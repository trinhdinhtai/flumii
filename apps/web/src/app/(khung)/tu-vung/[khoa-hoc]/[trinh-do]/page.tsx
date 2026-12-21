import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight, CircleCheck, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ProgressHeader } from "@/components/progress-header";
import type { CuratedDeckSummary } from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import {
  deckPath,
  learnPath,
  levelLabel,
  levelOfSlug,
  practicePath,
} from "@/app/tu-vung-labels";
import { LearnModeDialog } from "@/components/learn-mode-dialog";
import { deckProgress } from "@/app/tu-vung/deck-progress";
import { TOPIC_ICONS } from "../../topic-icons";
import { TOPIC_GRID, TopicsSkeleton } from "@/components/loading";

type Props = PageProps<"/tu-vung/[khoa-hoc]/[trinh-do]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { "khoa-hoc": slug, "trinh-do": levelParam } = await params;
  const course = await core.getCourse(slug);
  const level = course && levelOfSlug(course.levels, levelParam);
  const title =
    course && level
      ? `${course.title} ${levelLabel(course.levelScale, level)}`
      : "Khoá học";
  return { title: `${title} · Flumii` };
}

export default function BandPage({ params }: Props) {
  return (
    <div className="@container flex w-full flex-col gap-6">
      <Suspense fallback={<TopicsSkeleton />}>
        <BandTopics params={params} />
      </Suspense>
    </div>
  );
}

/** The Vocabulary Topics of one level of a Course, each linking to its Deck. */
async function BandTopics({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const { "khoa-hoc": slug, "trinh-do": levelParam } = await params;
  const course = await core.getCourse(slug);
  const level = course && levelOfSlug(course.levels, levelParam);
  if (!course || !level) notFound();
  // A Course has at most one Deck of each level and Topic (ADR 0005).
  const filter = { course: course.slug, level };
  const [decks, learned, inProgress] = await Promise.all([
    core.listCuratedDecks(filter),
    core.learnedWordCounts(learner.id, filter),
    core.decksInProgress(learner.id),
  ]);
  const studying = new Set(inProgress.map((d) => d.slug));
  if (decks.length === 0) notFound();
  // Tiếp tục goes to this level's Deck đang học sorted most recently: the first, as
  // decksInProgress puts the latest first.
  const resume = inProgress.find((d) => decks.some((deck) => deck.slug === d.slug));

  return (
    <>
      {/* Where the level sits is in the frame's bar above (@thanh). */}
      <ProgressHeader
        title={
          <>
            <span className="sr-only">{course.title} </span>
            {levelLabel(course.levelScale, level)}
          </>
        }
        label="Tiến độ của trình độ"
        progress={deckProgress(decks, learned)}
      >
        {/*
         * Straight into the Learn Session, in Ghi nhớ sâu, so a Deck under
         * way low in the grid needs no scrolling; Học nhanh is its card's.
         */}
        {resume && (
          <Link
            href={learnPath(resume)}
            className={buttonVariants({
              size: "lg",
              className: "h-11 w-full min-w-0 px-5 @xl:w-auto @xl:max-w-xs",
            })}
          >
            <Play aria-hidden />
            <span className="truncate">Tiếp tục: {resume.topic.name}</span>
          </Link>
        )}
      </ProgressHeader>
      <ul className={TOPIC_GRID}>
        {decks.map((deck) => (
          <li key={deck.slug}>
            <TopicCard
              deck={deck}
              learned={learned[deck.slug] ?? 0}
              studying={studying.has(deck.slug)}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * A Vocabulary Topic's Deck, with how much of it the Learner has learned;
 * clicking it opens the choice of how to learn it, or once learned, how to
 * practice it, with a way to its list of Words.
 */
function TopicCard({
  deck,
  learned,
  studying,
}: {
  deck: CuratedDeckSummary;
  learned: number;
  /** Whether the Learner has started sorting its Words and not finished. */
  studying: boolean;
}) {
  const Icon = TOPIC_ICONS[deck.topic.key];
  const done = deck.wordCount > 0 && learned >= deck.wordCount;
  const share = deck.wordCount > 0 ? learned / deck.wordCount : 0;

  return (
    <LearnModeDialog
      topicName={deck.topic.name}
      href={done ? practicePath(deck) : learnPath(deck)}
      practice={done}
      listHref={deckPath(deck)}
      className="group relative flex h-full w-full flex-col gap-4 text-left rounded-2xl bg-card p-4 ring-1 ring-foreground/10 outline-none transition-[box-shadow,background-color] duration-200 ease-out hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50 motion-safe:transition-[box-shadow,background-color,scale] motion-safe:active:scale-[0.99]"
    >
      {/* On the card's top edge, clear of the title. */}
      {studying && <Badge className="absolute -top-2.5 right-4">Đang học</Badge>}
      <span className="flex items-start gap-3">
        <span
          aria-hidden
          // The amber accent marks selection, not decoration (DESIGN.md): icons rest neutral,
          // so the topic under way, filled, is the one found at a glance.
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground",
            studying ? "bg-primary text-primary-foreground" : "bg-muted text-foreground/70",
          )}
        >
          <Icon className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold tracking-tight text-balance">{deck.topic.name}</span>
          {/* Where the Learner stands sits by the word count, so every bar spans the card. */}
          {done ? (
            // One phrase, like "Đã học 12/35 từ", so a narrow card wraps it as text.
            <span className="text-sm font-medium tabular-nums">
              <CircleCheck
                aria-hidden
                className="mr-1 inline size-3.5 align-[-0.15em] text-primary"
              />
              Đã học hết <span className="whitespace-nowrap">{deck.wordCount} từ</span>
            </span>
          ) : (
            <span className="text-sm text-muted-foreground tabular-nums">
              {/* An empty bar says not started; the count is all that needs saying. */}
              {learned > 0 && "Đã học "}
              <span className="whitespace-nowrap">
                {learned > 0 ? `${learned}/${deck.wordCount}` : deck.wordCount} từ
              </span>
            </span>
          )}
        </span>
        <ChevronRight
          aria-hidden
          className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5"
        />
      </span>
      <span aria-hidden className="mt-auto block h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${Math.round(share * 100)}%` }}
        />
      </span>
    </LearnModeDialog>
  );
}
