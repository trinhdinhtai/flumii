import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton, TOPIC_GRID } from "@/components/loading";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { DictationCard } from "../luyen-chinh-ta/dictation-card";

export const metadata: Metadata = { title: "Ngữ pháp · Flumii" };

export default function GrammarPage() {
  return (
    <div className="@container flex w-full flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Ngữ pháp</h1>
        <p className="text-muted-foreground">
          Mỗi bài giải thích một điểm ngữ pháp bằng tiếng Việt, kèm câu ví dụ để nghe. Bài xếp theo trình độ; bạn mở
          bài nào cũng được.
        </p>
      </header>
      <Suspense fallback={<PageSkeleton />}>
        <GrammarPath />
      </Suspense>
    </div>
  );
}

/** The published Grammar Lessons, by level, in the order the Operator set. */
async function GrammarPath() {
  await requireLearner();
  const path = await core.grammarPath();
  if (path.length === 0) return <p className="text-muted-foreground">Chưa có bài ngữ pháp nào.</p>;
  return path.map(({ level, lessons }) => (
    <section key={level} aria-labelledby={`trinh-do-${level}`} className="flex flex-col gap-3">
      <h2 id={`trinh-do-${level}`} className="text-lg font-semibold tracking-tight">
        Trình độ {level}
      </h2>
      <ol className={TOPIC_GRID}>
        {lessons.map((lesson, index) => (
          <li key={lesson.slug}>
            <DictationCard href={`/ngu-phap/${lesson.slug}`} title={lesson.title} detail={`Bài ${index + 1}`} />
          </li>
        ))}
      </ol>
    </section>
  ));
}
