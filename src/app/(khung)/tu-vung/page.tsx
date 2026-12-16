import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BookA, Bookmark } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { CourseBands, bandsOf } from "./course-bands";
import { BandsSkeleton } from "@/components/loading";
import { DICTIONARY_PATH, MY_LISTS_PATH } from "@/app/tu-vung-labels";
import { TodayPanel, TodayPanelSkeleton } from "@/components/today-panel";

export const metadata: Metadata = { title: "Từ vựng · Flumii" };

export default function VocabularyPage() {
  return (
    <div className="@container flex w-full flex-col gap-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Từ vựng</h1>
          <p className="text-muted-foreground">
            Chọn khoá học và trình độ theo mục tiêu của bạn, rồi mở một chủ đề để
            xem các từ trong đó.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link href={DICTIONARY_PATH} className={buttonVariants({ variant: "outline" })}>
            <BookA aria-hidden />
            Từ điển
          </Link>
          <Link href={MY_LISTS_PATH} className={buttonVariants({ variant: "outline" })}>
            <Bookmark aria-hidden />
            Sổ tay từ vựng
          </Link>
        </div>
      </header>
      <Suspense fallback={<TodayPanelSkeleton />}>
        <Today />
      </Suspense>
      <Suspense fallback={<BandsSkeleton />}>
        <CourseList />
      </Suspense>
    </div>
  );
}

/** Today's study, once the Learner has learned Words. */
async function Today() {
  const { learner } = await requireLearner();
  const [progress, inProgress] = await Promise.all([
    core.progress(learner.id),
    core.decksInProgress(learner.id),
  ]);
  if (progress.learnedWordCount === 0) return null;
  // decksInProgress puts the latest first.
  return <TodayPanel progress={progress} resume={inProgress[0]} />;
}

/** Every Course with published Decks, each with its levels. */
async function CourseList() {
  const { learner } = await requireLearner();
  const [courses, decks, learned, inProgress] = await Promise.all([
    core.listCourses(),
    core.listCuratedDecks(),
    core.learnedWordCounts(learner.id, {}),
    core.decksInProgress(learner.id),
  ]);
  const learnerDecks = { learned, studying: new Set(inProgress.map((d) => d.slug)) };
  // A Course shows once it has a published Deck.
  const open = courses.filter((course) => bandsOf(course, decks).length > 0);

  if (open.length === 0) {
    return <p className="text-muted-foreground">Chưa có khoá học nào.</p>;
  }
  return open.map((course) => (
    <CourseBands key={course.slug} course={course} decks={decks} learner={learnerDecks} />
  ));
}
