import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton, TOPIC_GRID } from "@/components/loading";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { DictationCard, LevelBadge } from "./dictation-card";
import { progressFact } from "./labels";

export const metadata: Metadata = { title: "Luyện nghe · Flumii" };

export default function DictationPage() {
  return (
    <div className="@container flex w-full flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Luyện nghe</h1>
        <p className="text-muted-foreground">
          Nghe từng câu tiếng Anh rồi gõ lại đúng câu vừa nghe. Chọn một bộ bài để bắt đầu.
        </p>
      </header>
      <Suspense fallback={<PageSkeleton />}>
        <UnfinishedLessons />
        <CollectionList />
      </Suspense>
    </div>
  );
}

/** The lessons the Learner left under way, the one last worked on first; nothing when there is none. */
async function UnfinishedLessons() {
  const { learner } = await requireLearner();
  const lessons = await core.unfinishedDictationLessons(learner.id);
  if (lessons.length === 0) return null;
  return (
    <section aria-labelledby="dang-do" className="flex flex-col gap-3">
      <h2 id="dang-do" className="text-lg font-semibold tracking-tight">
        Bài đang dở
      </h2>
      <ul className={TOPIC_GRID}>
        {lessons.map(({ id, title, level, collection, percent }) => (
          <li key={id}>
            <DictationCard
              href={`/luyen-nghe/${collection.slug}/${id}`}
              title={title}
              detail={[collection.name, progressFact(percent)]}
              badge={<LevelBadge level={level} />}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Every Dictation Collection with how many published lessons it has, and how many the Learner completed,
 * under the totals across them all.
 */
async function CollectionList() {
  const { learner } = await requireLearner();
  const collections = await core.dictationCollections(learner.id);
  if (collections.length === 0) {
    return <p className="text-muted-foreground">Chưa có bộ bài nghe nào.</p>;
  }
  const lessonTotal = collections.reduce((sum, { lessonCount }) => sum + lessonCount, 0);
  const completedTotal = collections.reduce((sum, { completedCount }) => sum + completedCount, 0);
  return (
    <section aria-labelledby="bo-bai" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="bo-bai" className="text-lg font-semibold tracking-tight">
          Bộ bài nghe
        </h2>
        <p className="text-sm text-muted-foreground">
          {lessonTotal} bài trong {collections.length} bộ · {completedTotal} đã hoàn thành
        </p>
      </div>
      <ul className={TOPIC_GRID}>
        {collections.map(({ slug, name, lessonCount, completedCount }) => (
          <li key={slug}>
            <DictationCard
              // A Collection with no lesson has nothing to open yet.
              href={lessonCount > 0 ? `/luyen-nghe/${slug}` : undefined}
              title={name}
              detail={lessonCount > 0 ? [`${lessonCount} bài`, `${completedCount} đã hoàn thành`] : ["Chưa có bài"]}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
