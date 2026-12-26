import type { Metadata } from "next";
import { Suspense } from "react";
import { GrammarPathSkeleton } from "@/components/loading";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { LessonPath } from "./lesson-path";

export const metadata: Metadata = { title: "Ngữ pháp · Flumii" };

export default function GrammarPage() {
  return (
    <div className="flex w-full max-w-6xl flex-col gap-6">
      <Suspense fallback={<GrammarPathSkeleton />}>
        <GrammarPath />
      </Suspense>
    </div>
  );
}

/**
 * The published Grammar Lessons as one path, easiest level first, under what
 * the page is for.
 */
async function GrammarPath() {
  const { learner } = await requireLearner();
  const path = await core.grammarPath(learner.id);

  return (
    <>
      <header className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">Ngữ pháp</h1>
        <p className="text-muted-foreground text-pretty">
          Mọi cấu trúc bạn sẽ gặp trong tiếng Anh thực tế, từ cơ bản đến nâng cao — có công thức, câu ví dụ và bài tập
          chấm ngay.
        </p>
      </header>

      {path.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-muted-foreground ring-1 ring-foreground/10">
          Chưa có bài ngữ pháp nào. Bài mới sẽ hiện ở đây khi được đăng.
        </p>
      ) : (
        <LessonPath path={path} />
      )}
    </>
  );
}
