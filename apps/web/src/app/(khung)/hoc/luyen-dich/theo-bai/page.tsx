import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CircleCheck } from "lucide-react";
import { isLevel, isUuid, LENGTH_LABELS } from "@/app/quan-ly/bai-doc/labels";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { directionFromSlug, directionSlug, sourceLang } from "@/app/hoc/luyen-dich/labels";
import { PracticeFilters } from "./practice-filters";
import { PageSkeleton } from "@/components/loading";

export const metadata: Metadata = { title: "Luyện dịch theo bài · Flumii" };

type SearchParams = PageProps<"/hoc/luyen-dich/theo-bai">["searchParams"];

export default function PassagesToTranslatePage({
  searchParams,
}: PageProps<"/hoc/luyen-dich/theo-bai">) {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Luyện dịch theo bài</h1>
        <p className="text-muted-foreground">
          Chọn một bài đọc và dịch lần lượt từng câu.
        </p>
      </header>
      <Suspense fallback={<PageSkeleton />}>
        <PassageList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function PassageList({ searchParams }: { searchParams: SearchParams }) {
  const { learner } = await requireLearner();
  const [params, preferences, topics] = await Promise.all([
    searchParams,
    core.translationPreferences(learner.id),
    core.listTopics(),
  ]);
  const direction = directionFromSlug(first(params["chieu"])) ?? preferences.direction;
  const levelParam = first(params["cap-do"]);
  const level = isLevel(levelParam) ? levelParam : preferences.level;
  const topicParam = first(params["chu-de"]);
  const topicId = topicParam && isUuid(topicParam) ? topicParam : undefined;

  const passages = await core.passagesToTranslate(learner.id, {
    level,
    direction,
    topicId,
  });

  return (
    <div className="flex flex-col gap-4">
      <PracticeFilters
        direction={direction}
        level={level}
        topicId={topicId}
        topics={topics}
      />
      {passages.length === 0 ? (
        <p className="rounded-xl p-6 text-center text-muted-foreground ring-1 ring-foreground/10">
          Chưa có bài đọc nào ở trình độ {level}
          {topicId ? " với chủ đề này" : ""}. Hãy thử trình độ hoặc chủ đề khác.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {passages.map((passage) => (
            <li key={passage.id}>
              <Link
                href={`/hoc/luyen-dich/theo-bai/${passage.id}?chieu=${directionSlug(direction)}`}
                className="flex flex-col gap-2 rounded-xl p-4 ring-1 ring-foreground/10 transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <p lang={sourceLang(direction)} className="line-clamp-2 font-medium">
                  {passage.firstSentence}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span>
                    {passage.topic.name} · {LENGTH_LABELS[passage.length]}
                  </span>
                  <span
                    className={
                      passage.finished
                        ? "flex items-center gap-1 font-medium text-primary tabular-nums"
                        : "tabular-nums"
                    }
                  >
                    {passage.finished && <CircleCheck aria-hidden className="size-4" />}
                    {passage.doneCount}/{passage.sentenceCount} câu
                    {passage.finished ? " · Đã xong" : ""}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
