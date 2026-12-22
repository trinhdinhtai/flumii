import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton, TOPIC_GRID } from "@/components/loading";
import { SearchX } from "lucide-react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { isLevel } from "@/app/quan-ly/bai-doc/labels";
import { SONG_COLLECTION_SLUG, type DictationLessonFilter } from "@flumii/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { DictationCard, LevelBadge } from "../dictation-card";
import { lessonDetail, statusFromSlug } from "../labels";
import { DictationLessonFilters } from "./dictation-lesson-filters";

type Props = PageProps<"/luyen-nghe/[bo]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const collection = await core.dictationCollection((await params).bo);
  return { title: `${collection?.name ?? "Bộ bài nghe"} · Luyện nghe · Flumii` };
}

export default function DictationCollectionPage({ params, searchParams }: Props) {
  return (
    <div className="@container flex w-full flex-col gap-6">
      {/* The way back is the breadcrumb in the frame's bar (@thanh). */}
      <Suspense fallback={<PageSkeleton />}>
        <Collection params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

/** The Collection's published lessons that match the search and filters, easiest level first. */
async function Collection({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { learner } = await requireLearner();
  const [{ bo }, query] = await Promise.all([params, searchParams]);
  const level = first(query["cap-do"]);
  const filter: DictationLessonFilter = {
    search: first(query["tim"])?.trim() || undefined,
    level: isLevel(level) ? level : undefined,
    status: statusFromSlug(first(query["trang-thai"])),
  };
  const filtered = Boolean(filter.search || filter.level || filter.status);
  const [collection, lessons] = await Promise.all([
    core.dictationCollection(bo),
    core.dictationLessons(learner.id, bo, filter),
  ]);
  if (!collection || !lessons) notFound();
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-balance">{collection.name}</h1>
      {lessons.length === 0 && !filtered ? (
        <p className="text-muted-foreground">Bộ này chưa có bài nào. Hãy thử một bộ khác nhé.</p>
      ) : (
        <>
          <DictationLessonFilters songs={collection.slug === SONG_COLLECTION_SLUG} />
          {lessons.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchX aria-hidden />
                </EmptyMedia>
                <EmptyTitle>Không có bài nào khớp</EmptyTitle>
                <EmptyDescription>Thử từ khoá khác hoặc bỏ bớt bộ lọc.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className={TOPIC_GRID}>
              {lessons.map(({ id, title, description, level, runCount, ...progress }) => (
                // Cards off screen are not drawn, as a Collection can have hundreds. That clips each
                // to its box, so the padding leaves room for the card's ring.
                <li key={id} className="-m-1 p-1 [contain-intrinsic-size:auto_10rem] [content-visibility:auto]">
                  <DictationCard
                    href={`/luyen-nghe/${collection.slug}/${id}`}
                    title={title}
                    description={description}
                    detail={lessonDetail(progress)}
                    badge={<LevelBadge level={level} />}
                    listens={runCount}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
