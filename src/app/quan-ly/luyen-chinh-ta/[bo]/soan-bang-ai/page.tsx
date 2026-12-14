import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading";
import { MAX_DICTATION_LESSONS_PER_RUN, SONG_COLLECTION_SLUG } from "@/core";
import { requireOperator } from "@/server/session";
import { OperatorShell } from "../../../operator-shell";
import { GenerateLessonsForm } from "./generate-lessons-form";

// A run may plan twice and write a Dictation Lesson twice, each call up to 60s.
export const maxDuration = 300;

export const metadata: Metadata = {
  title: "Soạn bài chính tả bằng AI · Flumii",
  robots: { index: false },
};

type Params = PageProps<"/quan-ly/luyen-chinh-ta/[bo]/soan-bang-ai">["params"];

export default function GenerateLessonsPage({
  params,
}: PageProps<"/quan-ly/luyen-chinh-ta/[bo]/soan-bang-ai">) {
  return (
    <OperatorShell back={{ href: "/quan-ly/luyen-chinh-ta", label: "Luyện chính tả" }}>
      <Suspense fallback={<PageSkeleton />}>
        <Generator params={params} />
      </Suspense>
    </OperatorShell>
  );
}

async function Generator({ params }: { params: Params }) {
  const operator = await requireOperator();
  const { bo } = await params;
  const collection = await operator.getDictationCollection(bo);
  // AI does not write lyrics (ADR 0009).
  if (!collection || collection.slug === SONG_COLLECTION_SLUG) notFound();

  return (
    <>
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Soạn bài bằng AI · {collection.name}</h1>
        <p className="text-muted-foreground">
          AI soạn tối đa {MAX_DICTATION_LESSONS_PER_RUN} bài mỗi lần, mỗi bài 10–20 câu kèm người nói, bản dịch
          và cách viết khác, tránh trùng tình huống với các bài đã có trong bộ. Bạn xem ước tính chi
          phí trước khi chạy. AI không bao giờ tự đăng bài: mọi bài là bản nháp chờ bạn duyệt.
        </p>
      </section>
      {operator.canGenerateDictationLessons ? (
        <GenerateLessonsForm collection={collection} />
      ) : (
        <p className="text-muted-foreground">
          Chưa cấu hình AI nên chưa soạn bài được. Bạn vẫn có thể soạn bài bằng tay ở trang bộ bài nghe.
        </p>
      )}
    </>
  );
}
