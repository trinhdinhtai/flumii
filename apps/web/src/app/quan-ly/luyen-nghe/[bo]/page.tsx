import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight, Plus, Sparkles } from "lucide-react";
import { PageSkeleton } from "@/components/loading";
import { Button, buttonVariants } from "@/components/ui/button";
import { SONG_COLLECTION_SLUG } from "@flumii/core";
import { requireOperator } from "@/server/session";
import { EmptyList, PageHeading, Panel, ROW_LINK, RowList, StateBadge } from "../../content-parts";
import { OperatorShell } from "../../operator-shell";
import { collectionTrail } from "../../trail";
import { CreateLessonForm } from "../lesson-forms";
import { CreateSongLessonForm } from "../song-forms";

export const metadata: Metadata = {
  title: "Bộ bài nghe · Quản lý nội dung · Flumii",
  robots: { index: false },
};

type Params = PageProps<"/quan-ly/luyen-nghe/[bo]">["params"];

export default function DictationCollectionPage({
  params,
}: PageProps<"/quan-ly/luyen-nghe/[bo]">) {
  return (
    <OperatorShell trail={collectionTrail(params)}>
      <Suspense fallback={<PageSkeleton />}>
        <Collection params={params} />
      </Suspense>
    </OperatorShell>
  );
}

async function Collection({ params }: { params: Params }) {
  const operator = await requireOperator();
  const { bo } = await params;
  const collection = await operator.getDictationCollection(bo);
  if (!collection) notFound();
  const lessons = await operator.listDictationLessons(collection.id);
  // Học qua bài hát holds Song Lessons only, and AI does not write lyrics (ADR 0009).
  const songs = collection.slug === SONG_COLLECTION_SLUG;

  return (
    <>
      <PageHeading
        title={collection.name}
        note={
          songs
            ? "Bài hát xếp theo trình độ. Mỗi bài nghe từ một video YouTube; bạn chép lời, AI không soạn bài cho bộ này."
            : operator.canGenerateDictationLessons
              ? "Bài nghe xếp theo trình độ. Bài mới bắt đầu là bản nháp; người học chưa thấy."
              : "Bài nghe xếp theo trình độ. Chưa cấu hình AI nên chưa soạn bài bằng AI được; bạn vẫn soạn tay được."
        }
        actions={
          songs ? (
            // With no songs yet, the form is already in view.
            lessons.length > 0 && (
              <a href="#them-bai-hat" className={buttonVariants()}>
                <Plus />
                Thêm bài hát
              </a>
            )
          ) : (
            <>
              {operator.canGenerateDictationLessons ? (
                <Link
                  href={`/quan-ly/luyen-nghe/${collection.slug}/soan-bang-ai`}
                  className={buttonVariants({ variant: "outline" })}
                >
                  <Sparkles />
                  Soạn bằng AI
                </Link>
              ) : (
                <Button variant="outline" disabled>
                  <Sparkles />
                  Soạn bằng AI
                </Button>
              )}
              <CreateLessonForm collectionId={collection.id} />
            </>
          )
        }
      />
      {lessons.length === 0 ? (
        <EmptyList
          title="Bộ này chưa có bài nào"
          description={songs ? "Thêm bài hát đầu tiên bằng link YouTube và lời bài hát." : "Soạn bài đầu tiên cho bộ này."}
        />
      ) : (
        <RowList>
          {lessons.map((lesson) => (
            <li key={lesson.id} className="flex">
              <Link href={`/quan-ly/luyen-nghe/${collection.slug}/${lesson.id}`} className={ROW_LINK}>
                <span className="w-8 shrink-0 text-sm font-medium text-muted-foreground">{lesson.level}</span>
                <span className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-center">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium">{lesson.title}</span>
                    {lesson.artist && <span className="text-sm text-muted-foreground">{lesson.artist}</span>}
                  </span>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {lesson.lineCount} {songs ? "dòng" : "câu"}
                  </span>
                </span>
                <span className="shrink-0 sm:w-24">
                  <StateBadge state={lesson.state} />
                </span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground max-sm:hidden" />
              </Link>
            </li>
          ))}
        </RowList>
      )}
      {songs && (
        <Panel id="them-bai-hat" className="scroll-mt-20">
          <CreateSongLessonForm />
        </Panel>
      )}
    </>
  );
}
