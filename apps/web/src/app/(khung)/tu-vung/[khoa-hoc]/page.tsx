import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { CourseBands } from "../course-bands";
import { deckProgress } from "@/app/tu-vung/deck-progress";
import { ProgressHeader } from "@/components/progress-header";
import { BandsSkeleton } from "@/components/loading";

type Props = PageProps<"/tu-vung/[khoa-hoc]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await core.getCourse((await params)["khoa-hoc"]);
  return { title: `${course?.title ?? "Khoá học"} · Flumii` };
}

export default function CoursePage({ params }: Props) {
  return (
    <div className="@container flex w-full flex-col gap-6">
      {/* The way back is the breadcrumb in the frame's bar (@thanh). */}
      <Suspense fallback={<BandsSkeleton header />}>
        <Bands params={params} />
      </Suspense>
    </div>
  );
}

/** The Course's levels that have published Decks. */
async function Bands({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const { "khoa-hoc": slug } = await params;
  const [course, decks, learned, inProgress] = await Promise.all([
    core.getCourse(slug),
    core.listCuratedDecks({ course: slug }),
    core.learnedWordCounts(learner.id, { course: slug }),
    core.decksInProgress(learner.id),
  ]);
  if (!course || decks.length === 0) notFound();
  const learnerDecks = { learned, studying: new Set(inProgress.map((d) => d.slug)) };
  return (
    <>
      <ProgressHeader
        title={course.title}
        label="Tiến độ của khoá học"
        progress={deckProgress(decks, learned)}
      />
      <CourseBands course={course} decks={decks} learner={learnerDecks} titled={false} />
    </>
  );
}
